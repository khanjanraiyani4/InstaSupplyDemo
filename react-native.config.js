// Push notifications are Android-only for now: iOS needs an Apple Developer
// account (APNs key + Push Notifications capability). Until then these
// native modules are not linked on iOS, so the iOS build is unchanged; the JS
// code checks Platform.OS. To enable iOS, remove the `ios: null` entries and
// follow the iOS steps in docs/push-notifications.md.
module.exports = {
    dependencies: {
        '@react-native-firebase/app': { platforms: { ios: null } },
        '@react-native-firebase/messaging': { platforms: { ios: null } },
        '@notifee/react-native': { platforms: { ios: null } },
    },
};
