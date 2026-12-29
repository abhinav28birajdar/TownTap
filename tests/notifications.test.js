const projectId = process.env.EXPO_PUBLIC_EAS_PROJECT_ID;
const owner = 'account-one';
const tokenKey = 'towntap-push-token';
const ownerKey = 'towntap-push-owner';
const flush = () => new Promise(resolve => setTimeout(resolve, 0));

afterEach(() => {
  if (projectId === undefined) delete process.env.EXPO_PUBLIC_EAS_PROJECT_ID;
  else process.env.EXPO_PUBLIC_EAS_PROJECT_ID = projectId;
});

function setup(platform = 'ios', configured = true) {
  jest.resetModules();
  if (configured) process.env.EXPO_PUBLIC_EAS_PROJECT_ID = 'local-test';
  else delete process.env.EXPO_PUBLIC_EAS_PROJECT_ID;
  const saved = new Map();
  const secure = {
    getItemAsync: jest.fn(async key => saved.get(key) ?? null),
    setItemAsync: jest.fn(async (key, value) => { saved.set(key, value); }),
    deleteItemAsync: jest.fn(async key => { saved.delete(key); }),
  };
  const callbacks = {};
  const close = { tap: jest.fn(), rotate: jest.fn() };
  const subscribe = key => jest.fn(handler => {
    callbacks[key] = handler;
    return { remove: close[key] };
  });
  const notifications = {
    AndroidImportance: { DEFAULT: 3 },
    setNotificationChannelAsync: jest.fn().mockResolvedValue(null),
    setNotificationHandler: jest.fn(),
    requestPermissionsAsync: jest.fn().mockResolvedValue({ granted: true }),
    getPermissionsAsync: jest.fn().mockResolvedValue({ granted: true }),
    getExpoPushTokenAsync: jest.fn().mockResolvedValue({ data: 'token-one' }),
    addNotificationResponseReceivedListener: subscribe('tap'),
    addPushTokenListener: subscribe('rotate'),
    getLastNotificationResponse: jest.fn().mockReturnValue(null),
    clearLastNotificationResponse: jest.fn(),
  };
  const execute = jest.fn().mockResolvedValue(true);
  jest.doMock('react-native', () => ({ Platform: { OS: platform } }));
  jest.doMock('expo-notifications', () => notifications);
  jest.doMock('expo-secure-store', () => secure);
  jest.doMock('../marketplace/backend', () => ({ execute }));
  return { push: require('../marketplace/push'), notifications, secure, execute, saved, callbacks, close };
}

test.each(['android', 'ios'])('%s registers and unregisters the device for its owner', async platform => {
  const { push, notifications, execute, saved } = setup(platform);
  await push.enablePush(owner);
  expect(notifications.getExpoPushTokenAsync).toHaveBeenCalledWith({ projectId: 'local-test' });
  expect(notifications.setNotificationChannelAsync).toHaveBeenCalledTimes(platform === 'android' ? 1 : 0);
  expect(execute).toHaveBeenCalledWith('registerPush', { token: 'token-one' });
  expect(saved.get(tokenKey)).toBe('token-one');
  expect(saved.get(ownerKey)).toBe(owner);
  await push.disablePush();
  expect(execute).toHaveBeenLastCalledWith('removePush', { token: 'token-one' });
  expect(saved.size).toBe(0);
});

test.each([['web', true], ['ios', false]])('%s blocks unavailable push before asking for permission', async (platform, configured) => {
  const { push, notifications, execute } = setup(platform, configured);
  await expect(push.enablePush(owner)).rejects.toThrow();
  expect(notifications.requestPermissionsAsync).not.toHaveBeenCalled();
  expect(execute).not.toHaveBeenCalled();
});

test('denied permission prevents registration and a secure storage failure rolls it back', async () => {
  const { push, notifications, execute, secure } = setup();
  notifications.requestPermissionsAsync.mockResolvedValueOnce({ granted: false });
  await expect(push.enablePush(owner)).rejects.toThrow();
  expect(execute).not.toHaveBeenCalled();
  expect(notifications.getExpoPushTokenAsync).not.toHaveBeenCalled();
  secure.setItemAsync.mockRejectedValueOnce(new Error('Storage unavailable'));
  await expect(push.enablePush(owner)).rejects.toThrow('Storage unavailable');
  expect(execute.mock.calls).toEqual([
    ['registerPush', { token: 'token-one' }],
    ['removePush', { token: 'token-one' }],
  ]);
});

test('only valid destinations open and listeners stop with the account', async () => {
  const { push, callbacks, close, notifications } = setup();
  let active = true;
  const open = jest.fn();
  const stop = await push.observePush(open, () => active, owner);
  const tap = data => callbacks.tap({ notification: { request: { content: { data } } } });
  const record = { screen: 'record', kind: 'orders', recordId: 'order_1' };
  const message = { ...record, screen: 'message', messageId: 'msg_1' };
  tap(record);
  tap(message);
  tap({ ...message, messageId: '../private' });
  tap({ ...record, recordId: '../private' });
  tap({ screen: 'unknown' });
  active = false;
  tap(record);
  expect(open.mock.calls).toEqual([[record], [message], [], []]);
  expect(notifications.clearLastNotificationResponse).toHaveBeenCalledTimes(4);
  stop();
  expect(close.tap).toHaveBeenCalledTimes(1);
  expect(close.rotate).toHaveBeenCalledTimes(1);
  expect(notifications.setNotificationHandler).toHaveBeenLastCalledWith(null);
});

test('rotation uses the supplied token once and never reassigns it to another account', async () => {
  const { push, notifications, saved, callbacks, execute } = setup();
  saved.set(ownerKey, owner);
  saved.set(tokenKey, 'token-one');
  const stop = await push.observePush(jest.fn(), () => true, owner);
  await flush();
  expect(execute).not.toHaveBeenCalled();
  const native = { type: 'ios', data: 'device-two' };
  notifications.getExpoPushTokenAsync.mockResolvedValue({ data: 'token-two' });
  callbacks.rotate(native);
  await flush();
  expect(notifications.getExpoPushTokenAsync).toHaveBeenLastCalledWith({ projectId: 'local-test', devicePushToken: native });
  expect(execute.mock.calls).toEqual([
    ['removePush', { token: 'token-one' }],
    ['registerPush', { token: 'token-two' }],
  ]);
  expect(saved.get(tokenKey)).toBe('token-two');
  saved.set(ownerKey, 'another-account');
  callbacks.rotate(native);
  await flush();
  expect(notifications.getExpoPushTokenAsync).toHaveBeenCalledTimes(2);
  expect(execute).toHaveBeenCalledTimes(2);
  stop();
});

test('revoking OS permission unregisters only the current device without prompting again', async () => {
  const { push, notifications, saved, execute } = setup();
  saved.set(ownerKey, owner);
  saved.set(tokenKey, 'token-one');
  notifications.getPermissionsAsync.mockResolvedValue({ granted: false });
  const stop = await push.observePush(jest.fn(), () => true, owner);
  await flush();
  expect(execute.mock.calls).toEqual([['removePush', { token: 'token-one' }]]);
  expect(saved.size).toBe(0);
  expect(notifications.requestPermissionsAsync).not.toHaveBeenCalled();
  stop();
});
