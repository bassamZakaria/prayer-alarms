import AppIntents
internal import ExpoAppIntents

struct RefreshAlarmsIntent: AppIntent {
  static let title: LocalizedStringResource = "Refresh Prayer Alarms"
  static let description = IntentDescription("Opens Prayer Alarms so it can schedule the next week of alarms.")
  static let openAppWhenRun: Bool = true

  @MainActor
  func perform() async throws -> some IntentResult {
    await AppIntentDispatcher.shared.dispatch(name: "refreshAlarms")
    // shortcut: fixed wait for the JS reschedule to finish before the automation's next action, replace with a completion signal if rescheduling ever takes longer
    try await Task.sleep(for: .seconds(8))
    return .result()
  }
}
