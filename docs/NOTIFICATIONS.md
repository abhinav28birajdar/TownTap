# Notifications

TownTap writes in-app notices for application decisions, new bookings or orders, status changes, rescheduling and delivery assignments. Realtime refreshes each signed-in recipient's list. Marking a notice read is restricted to the recipient.

Android users can register or remove a device in Notifications. Each notice and its push jobs are saved in one Appwrite transaction. The worker submits generic notifications to Expo, checks receipts on its scheduled runs and removes unregistered tokens. Tapping a notification opens the signed-in account's inbox. Configure the Expo project and FCM v1 credentials before testing delivery on a physical Android device. iOS push distribution is deferred.
