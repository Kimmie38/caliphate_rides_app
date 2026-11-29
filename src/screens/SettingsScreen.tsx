import Constants from "expo-constants";
import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { useEffect, useState } from "react";
import { Linking, Pressable, ScrollView, Switch, View, Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, { FadeInDown } from "react-native-reanimated";
import { appAlert } from "../components/AppAlert";
import { Icon } from "../components/Icon";
import { IconButton, Segmented, SettingRow, tap, Txt } from "../components/ui";
import { Card, Group } from "../components/visual";
import { BRAND } from "../config/brand";
import { LANGS, t, useI18n, type Lang } from "../i18n";
import { goBack } from "../lib/nav";
import { disableRideReminders, enableRideReminders } from "../lib/rideReminders";
import { router } from "expo-router";
import { useTheme, type ThemeMode } from "../theme/ThemeProvider";
import { fonts } from "../theme/tokens";

const RIDE_REMINDERS_KEY = "cr.ride-reminders";

/** A phrase in each language, so people who can't read one of them still recognise their own. */
const SAMPLE: Record<Lang, { greeting: string; line: string }> = {
  en: { greeting: "Hello", line: "Book a keke or car around Sokoto" },
  ha: { greeting: "Sannu", line: "Yi odar keke ko mota a cikin Sokoto" },
};

/** Settings for riders and drivers: language, appearance, and about the app. */
export function SettingsScreen({ who, back }: { who: "rider" | "driver"; back: "/(tabs)/account" | "/driver/account" }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { lang, setLang } = useI18n();
  const { mode, setMode } = useTheme();
  const version = Constants.expoConfig?.version ?? "";
  const [rideRemindersEnabled, setRideRemindersEnabled] = useState(false);
  const [rideRemindersReady, setRideRemindersReady] = useState(false);
  const [rideRemindersBusy, setRideRemindersBusy] = useState(false);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(RIDE_REMINDERS_KEY)
      .then((value) => { if (active) setRideRemindersEnabled(value === "true"); })
      .catch((error) => {
        console.warn("[ride reminders] couldn't load reminder preference:", error);
        if (active) appAlert(t("Couldn't load reminder settings"), t("Please close Settings and try again."));
      })
      .finally(() => { if (active) setRideRemindersReady(true); });
    return () => { active = false; };
  }, []);

  const toggleRideReminders = async (enabled: boolean) => {
    if (!rideRemindersReady || rideRemindersBusy) return;
    setRideRemindersBusy(true);
    try {
      if (enabled) {
        if (!(await enableRideReminders())) {
          appAlert(
            t("Notifications are off"),
            t("Allow notifications for Caliphate Rides to receive ride reminders."),
            [
              { text: t("Open settings"), onPress: () => { Linking.openSettings().catch((error) => console.warn("[ride reminders] couldn't open notification settings:", error)); } },
              { text: t("Not now"), style: "cancel" },
            ],
            { icon: "bell" },
          );
          return;
        }
        await AsyncStorage.setItem(RIDE_REMINDERS_KEY, "true");
      } else {
        if (!(await disableRideReminders())) {
          appAlert(t("Couldn't turn off reminders"), t("Please try again."));
          return;
        }
        await AsyncStorage.removeItem(RIDE_REMINDERS_KEY);
      }
      setRideRemindersEnabled(enabled);
    } catch (error) {
      if (enabled) await disableRideReminders();
      console.warn("[ride reminders] couldn't save reminder preference:", error);
      appAlert(t("Couldn't save reminder settings"), t("Please try again."));
    } finally {
      setRideRemindersBusy(false);
    }
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.canvas }} contentContainerStyle={{ paddingTop: insets.top + 12, paddingHorizontal: 20, paddingBottom: insets.bottom + 32, gap: 18 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <IconButton name="back" label={t("Back")} onPress={() => goBack(back)} size={44} style={{ borderRadius: 14 }} />
        <Txt variant="page" style={{ flex: 1 }}>{t("Settings")}</Txt>
      </View>

      {/* Language */}
      <Animated.View entering={FadeInDown.duration(350)} style={{ gap: 10 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Icon name="language" size={20} color={colors.greenText} />
          <Txt variant="heading">{t("Language")}</Txt>
          <Txt variant="caption" color="muted">· Harshe</Txt>
        </View>
        <View accessibilityRole="radiogroup" style={{ flexDirection: "row", gap: 12 }}>
          {LANGS.map((l) => {
            const on = l.value === lang;
            return (
              <Pressable
                key={l.value}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                accessibilityLabel={l.native}
                onPress={() => { tap(); setLang(l.value); }}
                style={({ pressed }) => ({
                  flex: 1, borderRadius: 22, padding: 16, gap: 10, borderWidth: 2,
                  borderColor: on ? colors.green : colors.line, backgroundColor: on ? colors.greenSoft : colors.paper,
                  transform: [{ scale: pressed ? 0.98 : 1 }],
                })}
              >
                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                  <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: on ? colors.green : colors.mist, alignItems: "center", justifyContent: "center" }}>
                    <Txt style={{ fontFamily: fonts.displayHeavy, fontSize: 16, color: on ? colors.greenInk : colors.ink }}>{l.value === "en" ? "EN" : "HA"}</Txt>
                  </View>
                  <View style={{ width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: on ? colors.green : colors.line, backgroundColor: on ? colors.green : "transparent", alignItems: "center", justifyContent: "center" }}>
                    {on ? <Icon name="checkmark" size={14} color={colors.greenInk} /> : null}
                  </View>
                </View>
                <View style={{ gap: 2 }}>
                  <Txt style={{ fontFamily: fonts.display, fontSize: 18 }}>{l.native}</Txt>
                  <Txt variant="caption" color="muted" numberOfLines={2}>{SAMPLE[l.value].greeting}! {SAMPLE[l.value].line}</Txt>
                </View>
              </Pressable>
            );
          })}
        </View>
        <Txt variant="caption" color="muted">{t("The app remembers your choice, even after you close it.")}</Txt>
      </Animated.View>

      {/* Appearance */}
      <Animated.View entering={FadeInDown.duration(350).delay(60)}>
        <Card style={{ gap: 12 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Icon name="moon" size={20} color={colors.greenText} />
            <Txt variant="heading">{t("Appearance")}</Txt>
          </View>
          <Segmented<ThemeMode>
            value={mode}
            onChange={setMode}
            options={[{ value: "light", label: t("Light") }, { value: "dark", label: t("Dark") }, { value: "system", label: t("Match phone") }]}
          />
        </Card>
      </Animated.View>

      {who === "rider" && Platform.OS !== "web" ? (
        <Animated.View entering={FadeInDown.duration(350).delay(90)}>
          <Card style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <View style={{ width: 42, height: 42, borderRadius: 14, backgroundColor: colors.greenSoft, alignItems: "center", justifyContent: "center" }}>
              <Icon name="bell" size={20} color={colors.greenText} />
            </View>
            <View style={{ flex: 1, gap: 3 }}>
              <Txt variant="bodyStrong">{t("Ride reminders")}</Txt>
              <Txt variant="caption" color="muted">{t("A reminder every 8 hours to book a ride.")}</Txt>
            </View>
            <Switch
              accessibilityLabel={t("Ride reminders")}
              value={rideRemindersEnabled}
              disabled={!rideRemindersReady || rideRemindersBusy}
              onValueChange={toggleRideReminders}
              trackColor={{ false: colors.line, true: colors.green }}
              thumbColor={colors.paper}
            />
          </Card>
        </Animated.View>
      ) : null}

      {/* About */}
      <Animated.View entering={FadeInDown.duration(350).delay(120)} style={{ gap: 10 }}>
        <Txt variant="heading">{t("About")}</Txt>
        <Group>
          <SettingRow icon="help" tone="mosque" title={who === "driver" ? t("Driver support") : t("Help and support")} detail={BRAND.supportPhones}
            onPress={() => Linking.openURL(`tel:${BRAND.supportPhone}`)} />
          <SettingRow icon="shield" tone="green" title={t("Your data")} detail={t("Kept private. Only Caliphate Rides staff can see it.")} />
          <SettingRow icon="info" tone="school" title={BRAND.name} detail={t("Version {0}", version)} />
        </Group>
      </Animated.View>

      {/* Account (Apple and Google require a way to delete it from inside the app) */}
      <Animated.View entering={FadeInDown.duration(350).delay(180)} style={{ gap: 10 }}>
        <Txt variant="heading">{t("Your account")}</Txt>
        <Group>
          <SettingRow icon="lock" title={t("Sign-in PIN")} detail={t("Change the 4-digit PIN you sign in with")}
            onPress={() => router.push(who === "driver" ? "/driver/change-pin" : "/change-pin")} />
          <SettingRow icon="close" danger title={t("Delete account")} detail={t("Remove your account and personal details")}
            onPress={() => router.push(who === "driver" ? "/driver/delete-account" : "/delete-account")} />
        </Group>
      </Animated.View>
    </ScrollView>
  );
}
