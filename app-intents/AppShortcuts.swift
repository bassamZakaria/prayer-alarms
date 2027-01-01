import AppIntents

struct AppShortcuts: AppShortcutsProvider {
  static var appShortcuts: [AppShortcut] {
    AppShortcut(
      intent: RefreshAlarmsIntent(),
      phrases: [
        "Refresh alarms in \(.applicationName)"
      ],
      shortTitle: "Refresh Prayer Alarms",
      systemImageName: "arrow.clockwise"
    )
  }
}
