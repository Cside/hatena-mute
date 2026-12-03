import { IndexedDb } from '../storage/IndexedDb';

const INTERVAL_MINUTES = 24 * 60; // 24 hours
const OLDER_THAN = 30 * 24 * 60 * 60 * 1000; // 30 days
const ALARM_NAME = 'delete-muted-entries';

const db = new IndexedDb();
db.open(); // eslint-disable-line @typescript-eslint/no-floating-promises

async function ensureAlarm() {
  const alarm = await chrome.alarms.get(ALARM_NAME);

  if (alarm) return;
  console.info(`[deletion] alarm is created`);

  await chrome.alarms.create(ALARM_NAME, {
    delayInMinutes: 0,
    periodInMinutes: INTERVAL_MINUTES,
    persistAcrossSessions : true, // 拡張が更新されるまでは保持
  });
}

chrome.alarms.onAlarm.addListener(async (alarm) => {
  switch (alarm.name) {
    case ALARM_NAME: {
      const now = new Date();
      console.info(`[deletion] Deletion started at ${now.toLocaleString('ja-JP')}`);

      await db.waitForConnection();
      const length = await db.mutedEntries.deleteAll({
        olderThan: new Date(Date.now() - OLDER_THAN),
      });

      console.info(`  [deletion] Deleted ${length} records`);

      const nextScheduled = new Date(now.getTime());
      nextScheduled.setMinutes(now.getMinutes() + INTERVAL_MINUTES);
      console.info(`  [deletion] Next scheduled: ${nextScheduled.toLocaleString('ja-JP')}`);
      break;
    }
    default:
      throw new Error(`Unknown alarm: ${alarm.name}`);
  }
});

chrome.runtime.onStartup.addListener(async () => {
  await ensureAlarm();
});

chrome.runtime.onInstalled.addListener(async () => {
  await ensureAlarm();
});
