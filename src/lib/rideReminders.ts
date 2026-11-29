import type * as NotificationsModule from "expo-notifications";
import { Platform } from "react-native";
import { optional } from "./optional";
import { t } from "../i18n";

const loaded = optional(() => require("expo-notifications") as typeof NotificationsModule);
const Notifications = loaded as typeof NotificationsModule;
const CHANNEL = "ride-reminders";
const KIND = "ride-reminder";
const REMINDER_INTERVAL_SECONDS = 8 * 60 * 60;
const GREEN = "#00874F";

export async function enableRideReminders(): Promise<boolean> {
  if (Platform.OS === "web" || !loaded) return false;

  try {
    const permission = await Notifications.getPermissionsAsync();
    const allowed = permission.granted
      || permission.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL;
    if (!allowed) {
      if (!permission.canAskAgain) return false;
      const requested = await Notifications.requestPermissionsAsync({
        ios: { allowAlert: true, allowSound: true, allowBadge: false },
      });
      if (!requested.granted && requested.ios?.status !== Notifications.IosAuthorizationStatus.PROVISIONAL) return false;
    }

    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });

    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync(CHANNEL, {
        name: t("Ride reminders"),
        description: t("Reminders to book a ride with Caliphate Rides."),
        importance: Notifications.AndroidImportance.DEFAULT,
        lightColor: GREEN,
        showBadge: false,
      });
    }

    const existing = (await Notifications.getAllScheduledNotificationsAsync())
      .filter((notification) => notification.content.data?.kind === KIND);

    if (existing.length) {
      await Promise.all(existing.slice(1).map(({ identifier }) => Notifications.cancelScheduledNotificationAsync(identifier)));
      return true;
    }

    await Notifications.scheduleNotificationAsync({
      content: {
        title: t("Need a ride?"),
        body: t("Use Caliphate Rides to get to your destination. Book a ride whenever you're ready."),
        data: { kind: KIND },
        sound: "default",
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: REMINDER_INTERVAL_SECONDS,
        repeats: true,
        ...(Platform.OS === "android" ? { channelId: CHANNEL } : {}),
      },
    });
    return true;
  } catch (error) {
    console.warn("[ride reminders] couldn't schedule reminders:", error);
    return false;
  }
}

export async function disableRideReminders(): Promise<boolean> {
  if (Platform.OS === "web" || !loaded) return true;

  try {
    const existing = (await Notifications.getAllScheduledNotificationsAsync())
      .filter((notification) => notification.content.data?.kind === KIND);
    await Promise.all(existing.map(({ identifier }) => Notifications.cancelScheduledNotificationAsync(identifier)));
    return true;
  } catch (error) {
    console.warn("[ride reminders] couldn't cancel reminders:", error);
    return false;
  }
}
