export type StartupProgress = {
  percent: number;
  current?: string;
  completed?: string;
};

/** Track parallel downloads and reserve the last step for rendering the workspace. */
export async function prepareWorkspace(
  resources: ReadonlyMap<string, Promise<unknown>>,
  workspace: string,
  render: () => Promise<void>,
  report: (progress: StartupProgress) => void,
) {
  const pending = new Set([...resources.keys(), workspace]);
  const total = pending.size;
  function update(completed?: string) {
    // A failed download ends this startup, even if other requests finish later.
    if (completed && !pending.delete(completed)) return;
    report({
      percent: Math.round(100 * (total - pending.size) / total),
      current: pending.values().next().value,
      completed,
    });
  }

  update();
  try {
    await Promise.all(Array.from(resources, async ([name, task]) => {
      await task;
      update(name);
    }));
    await render();
    update(workspace);
  } finally {
    pending.clear();
  }
}
