// SPDX-License-Identifier: GPL-3.0-or-later
//
// util.c SetITimer (Mark H. Weaver, 1994-1999): one alarm timer, as setitimer
// gives it. Times are in microseconds. The scheduler is { now(), set(callback,
// delay), clear(handle) }, so that tests can run the game on their own clock.

export class IntervalTimer {
  constructor(scheduler, onAlarm) {
    this.scheduler = scheduler;
    this.onAlarm = onAlarm;
    this.interval = 0;
    this.due = 0;
    this.handle = null;
  }

  // The first alarm comes after `value`, the following ones every `interval`.
  // A zero value stops the timer; a zero interval gives a single alarm.
  // Returns the time that was left before the next alarm.
  set(interval, value) {
    let left = 0;
    if (this.handle !== null) {
      left = Math.max(1, this.due - this.scheduler.now());
      this.scheduler.clear(this.handle);
      this.handle = null;
    }
    this.interval = interval;
    if (value > 0) this.arm(this.scheduler.now() + value);
    return left;
  }

  arm(due) {
    this.due = due;
    this.handle = this.scheduler.set(() => this.fire(), Math.max(0, due - this.scheduler.now()));
  }

  fire() {
    this.handle = null;
    if (this.interval > 0) {
      const now = this.scheduler.now();
      const next = this.due + this.interval;
      // Alarms that were missed (a sleeping tab) merge into one, like SIGALRM.
      this.arm(next > now ? next : now + this.interval);
    }
    this.onAlarm();
  }
}
