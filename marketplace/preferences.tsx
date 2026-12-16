import AsyncStorage from '@react-native-async-storage/async-storage';
import { createInstance } from 'i18next';
import { createContext, useContext, useEffect, useState, type PropsWithChildren } from 'react';
import { useColorScheme } from 'react-native';

const messages: Record<string, [string, string]> = {
  'Welcome to TownTap': ['TownTap में आपका स्वागत है', 'TownTap मध्ये आपले स्वागत आहे'],
  'Local shops and services, close to home.': ['आपके पास की दुकानें और सेवाएँ', 'तुमच्या जवळची दुकाने आणि सेवा'],
  'Sign in or create an account with your email.': ['ईमेल से साइन इन करें या खाता बनाएँ।', 'ईमेल वापरून लॉग इन करा किंवा खाते तयार करा.'],
  'Email address': ['ईमेल पता', 'ईमेल पत्ता'],
  'Password': ['पासवर्ड', 'पासवर्ड'],
  'Use a password': ['पासवर्ड का उपयोग करें', 'पासवर्ड वापरा'],
  'Use email code': ['ईमेल कोड का उपयोग करें', 'ईमेल कोड वापरा'],
  'Sign in': ['साइन इन करें', 'लॉग इन करा'],
  'Email code': ['ईमेल कोड', 'ईमेल कोड'],
  'Check your inbox': ['अपना ईमेल देखें', 'तुमचा ईमेल तपासा'],
  'Send email code': ['ईमेल पर कोड भेजें', 'ईमेलवर कोड पाठवा'],
  'Verify code': ['कोड जाँचें', 'कोड तपासा'],
  'Explore as a guest': ['बिना खाते के देखें', 'खात्याशिवाय पाहा'],
  'Explore local businesses': ['आसपास के व्यवसाय खोजें', 'जवळचे व्यवसाय शोधा'],
  'Business name': ['व्यवसाय का नाम', 'व्यवसायाचे नाव'],
  'Use my location': ['मेरा स्थान इस्तेमाल करें', 'माझे स्थान वापरा'],
  'Show all areas': ['सभी इलाके देखें', 'सर्व परिसर दाखवा'],
  'All categories': ['सभी श्रेणियाँ', 'सर्व श्रेणी'],
  'Be the first business here': ['पहला व्यवसाय जोड़ें', 'पहिला व्यवसाय जोडा'],
  'Sign in to list a business': ['व्यवसाय जोड़ने के लिए साइन इन करें', 'व्यवसाय जोडण्यासाठी लॉग इन करा'],
  'There are no published listings yet. Add your shop or service to start taking orders and bookings after approval.': ['यहाँ अभी कोई दुकान या सेवा सूचीबद्ध नहीं है। अपना व्यवसाय जोड़ें और स्वीकृति के बाद ऑर्डर और बुकिंग लें।', 'अद्याप कोणतीही नोंद नाही. दुकान किंवा सेवा जोडा आणि मंजुरीनंतर ऑर्डर व बुकिंग घ्या.'],
  'Discover': ['खोजें', 'शोधा'], 'Saved': ['सहेजे गए', 'जतन केलेले'],
  'Bookings & orders': ['बुकिंग और ऑर्डर', 'बुकिंग आणि ऑर्डर'],
  'Business': ['व्यवसाय', 'व्यवसाय'], 'Deliveries': ['डिलीवरी', 'वितरण'],
  'Notifications': ['सूचनाएँ', 'सूचना'], 'Support': ['सहायता', 'मदत'],
  'Account': ['खाता', 'खाते'], 'Approvals': ['स्वीकृतियाँ', 'मंजुरी'],
  'Sign out': ['साइन आउट करें', 'लॉग आउट करा'], 'Retry': ['फिर कोशिश करें', 'पुन्हा प्रयत्न करा'],
  'Services': ['सेवाएँ', 'सेवा'], 'Products': ['उत्पाद', 'उत्पादने'],
  'Bookings': ['बुकिंग', 'बुकिंग'], 'Orders': ['ऑर्डर', 'ऑर्डर'],
  'View details': ['विवरण देखें', 'तपशील पाहा'], 'Add to cart': ['कार्ट में जोड़ें', 'कार्टमध्ये जोडा'],
  'Book service': ['सेवा बुक करें', 'सेवा बुक करा'], 'Review order': ['ऑर्डर जाँचें', 'ऑर्डर तपासा'],
  'Place order': ['ऑर्डर दें', 'ऑर्डर द्या'], 'Request booking': ['बुकिंग का अनुरोध करें', 'बुकिंगची विनंती करा'],
  'Delivery address': ['डिलीवरी का पता', 'वितरणाचा पत्ता'], 'Pay at store': ['दुकान पर भुगतान करें', 'दुकानात पैसे द्या'],
  'Back': ['वापस', 'मागे'], 'Load more': ['और देखें', 'आणखी पाहा'],
  'Light': ['हल्का', 'उजळ'], 'Dark': ['गहरा', 'गडद'], 'System': ['सिस्टम', 'सिस्टम'],
  'Language and theme': ['भाषा और थीम', 'भाषा आणि थीम'],
  'Reconnect to continue.': ['जारी रखने के लिए दोबारा जुड़ें।', 'पुढे जाण्यासाठी पुन्हा कनेक्ट करा.'],
};
const dictionary = (n: number) => Object.fromEntries(Object.entries(messages).map(([key, values]) => [key, values[n]]));
const i18n = createInstance();
void i18n.init({ lng: 'en', fallbackLng: 'en', initAsync: false, keySeparator: false, nsSeparator: false,
  resources: { en: { translation: {} }, hi: { translation: dictionary(0) }, mr: { translation: dictionary(1) } } });

type Locale = 'en' | 'hi' | 'mr';
type Theme = 'System' | 'Light' | 'Dark';
type Settings = { language: Locale; theme: Theme };
const defaults: Settings = { language: 'en', theme: 'System' };
const key = 'towntap.display.v1';
const Context = createContext({ ...defaults, dark: false, save: (_next: Settings) => {}, t: (value: string) => value });
export const usePreferences = () => useContext(Context);
export function Preferences({ children }: PropsWithChildren) {
  const [settings, setSettings] = useState(defaults);
  const system = useColorScheme();
  useEffect(() => {
    void AsyncStorage.getItem(key).then(saved => {
      if (!saved) return;
      const value = JSON.parse(saved);
      if (['en', 'hi', 'mr'].includes(value.language) && ['System', 'Light', 'Dark'].includes(value.theme)) setSettings(value);
    }).catch(() => {});
  }, []);
  function save(next: Settings) {
    setSettings(next);
    void AsyncStorage.setItem(key, JSON.stringify(next)).catch(() => {});
  }
  const dark = settings.theme === 'System' ? system === 'dark' : settings.theme === 'Dark';
  const t = (value: string) => i18n.t(value, { lng: settings.language, defaultValue: value });
  return <Context.Provider value={{ ...settings, dark, t, save }}>{children}</Context.Provider>;
}
