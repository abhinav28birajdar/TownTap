# Location tracking

An assigned delivery partner can start location sharing after an order is dispatched. The native foreground screen watches Expo Location. An explicit background option registers an Expo task, records the active order in SecureStore and uses the platform's location permissions and service indicators. The task sends only recent positions. The server verifies that the caller is assigned and the order is still out for delivery.

The app shows the latest authorized location on an OpenFreeMap MapLibre render on Android and iOS. The web route uses an OpenStreetMap link. Geoapify provides optional address suggestions through the API function. Test OS background behavior and location stop conditions on devices. [MapLibre Expo setup](https://maplibre.org/maplibre-react-native/docs/setup/expo/) · [Geoapify address autocomplete](https://apidocs.geoapify.com/docs/geocoding/address-autocomplete/)
