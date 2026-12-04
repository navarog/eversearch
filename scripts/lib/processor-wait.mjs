// How long the browser started by this script was ready to run but had to
// wait for a processor. A frame time only says something about the page when
// the machine that measures it was free: on a busy machine the browser's
// threads wait their turn, and the frame that was due meanwhile comes late.
//
// Linux only (it reads /proc); elsewhere the snapshot is null and nothing is said.
// Seen on a shared 64-processor machine, 60 scrolls of the demo: in the 58
// scrolls with every frame on time Chromium's GPU process waited 43 ms at
// most; in the 2 with late frames it waited 91 and 328 ms.
import { readFileSync, readdirSync } from 'node:fs';

const read = (file) => {
  try {
    return readFileSync(file, 'utf8');
  } catch {
    return null; // the process or thread is gone
  }
};

/**
 * The threads of Chromium that a frame passes through: the page's main thread
 * and its compositor, the GPU process and the display compositor in it. (Names
 * as the kernel has them, cut to 15 letters.)
 */
export const FRAME_THREADS = ['CrRendererMain', 'Compositor', 'CrGpuMain', 'VizCompositorTh'];

/**
 * Every thread of every process below `root` (this process by default): its
 * name and the milliseconds it has spent waiting for a processor so far.
 */
export function waitSnapshot(root = process.pid) {
  let pids;
  try {
    pids = readdirSync('/proc').filter((name) => /^\d+$/.test(name));
  } catch {
    return null;
  }
  const parent = new Map();
  for (const pid of pids) {
    // "pid (name) state ppid …": the name may hold spaces and brackets, so count from the last ")".
    const stat = read(`/proc/${pid}/stat`);
    if (stat) parent.set(pid, stat.slice(stat.lastIndexOf(')') + 2).split(' ')[1]);
  }
  const below = new Set([String(root)]);
  for (let grew = true; grew; ) {
    grew = false;
    for (const [pid, above] of parent) {
      if (below.has(above) && !below.has(pid)) {
        below.add(pid);
        grew = true;
      }
    }
  }
  below.delete(String(root));
  const waited = new Map();
  for (const pid of below) {
    let threads;
    try {
      threads = readdirSync(`/proc/${pid}/task`);
    } catch {
      continue;
    }
    for (const thread of threads) {
      // schedstat: time on a processor, time waiting for one (both in ns), number of turns.
      const stat = read(`/proc/${pid}/task/${thread}/schedstat`);
      const name = read(`/proc/${pid}/task/${thread}/comm`);
      if (stat && name) waited.set(`${pid}/${thread}`, { name: name.trim(), ms: Number(stat.split(' ')[1]) / 1e6 });
    }
  }
  return waited.size > 0 ? waited : null;
}

/**
 * Between two snapshots: the longest that one of the named threads waited, in
 * ms. Null when there is nothing to compare, or none of the threads is there.
 */
export function longestWait(before, after, names = FRAME_THREADS) {
  if (!before || !after) return null;
  let longest = null;
  for (const [thread, now] of after) {
    if (!names.includes(now.name)) continue;
    longest = Math.max(longest ?? 0, now.ms - (before.get(thread)?.ms ?? 0));
  }
  return longest;
}

/** Above this, a scroll's frame times say more about the machine than about the page. */
export const BUSY_MACHINE_MS = 50;
