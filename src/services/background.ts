import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';

import { rescheduleAll } from './scheduler';

const TASK_NAME = 'prayer-alarms-top-up';

TaskManager.defineTask(TASK_NAME, async () => {
  try {
    await rescheduleAll();
    return BackgroundTask.BackgroundTaskResult.Success;
  } catch (error) {
    console.error('Background reschedule failed', error);
    return BackgroundTask.BackgroundTaskResult.Failed;
  }
});

export const registerBackgroundTopUp = async () => {
  if (await TaskManager.isTaskRegisteredAsync(TASK_NAME)) return;
  await BackgroundTask.registerTaskAsync(TASK_NAME, { minimumInterval: 12 * 60 });
};
