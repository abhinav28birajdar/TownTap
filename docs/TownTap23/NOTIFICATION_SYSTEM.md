# Notifications and reminders

Each action writes a recipient-only notification in the same transaction as its domain change. Realtime refreshes the inbox. Push delivery is an optional second path. A recipient can mute purchases, security, work, messages or support. Promotions require opt-in. The public push body stays generic.

Booking confirmation schedules a private reminder for approximately one hour before the appointment. For nearer visits, delivery starts at least a minute after confirmation. Visits within ten minutes skip the reminder. A reschedule replaces or removes the job. A worker checks current status and time, notifies the customer and the assigned professional or owner, then deletes the job in the same transaction. A duplicate worker may encounter a conflict. The next run rechecks remaining jobs.

For staging, bind TOWNTAP_PUSH_PROJECT_ID to the isolated project on the API, worker and media handler. Configure the correct FCM or APNs credentials and associate a physical build with the Expo project. Enroll only authorized test devices. Verify foreground, background, cold launch, mute, sign-out, revoked devices and invalid tokens. Test a reminder after rescheduling and confirm silence after cancellation.

Inspect push_queue state, attempts and nextAt on the server. A growing due queue or repeated provider failures require operator investigation. Recheck credentials and event subscriptions before retrying. Never copy push tokens into a test fixture or restored project.
