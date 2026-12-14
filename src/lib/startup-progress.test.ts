import { expect, it, vi } from "vitest";
import { prepareWorkspace, type StartupProgress } from "./startup-progress";

it("reports actual completion order and waits for the rendered workspace before 100%", async () => {
  const updates: StartupProgress[] = [];
  let finishEditor!: () => void;
  const editor = new Promise<void>(resolve => { finishEditor = resolve; });
  const render = vi.fn(async () => {
    expect(updates.at(-1)).toEqual({ percent: 67, current: "Workspace", completed: "Editor" });
  });
  const ready = prepareWorkspace(
    new Map([["Editor", editor], ["Fonts", Promise.resolve()]]),
    "Workspace", render, update => updates.push(update),
  );

  await Promise.resolve();
  expect(updates[0].percent).toBe(0);
  expect(updates.at(-1)).toEqual({ percent: 33, current: "Editor", completed: "Fonts" });
  expect(render).not.toHaveBeenCalled();
  finishEditor();
  await ready;
  expect(render).toHaveBeenCalledOnce();
  expect(updates.at(-1)).toEqual({ percent: 100, current: undefined, completed: "Workspace" });
});

it("keeps the studio closed and stops reporting progress after a failed download", async () => {
  const report = vi.fn();
  const render = vi.fn();
  let finishFonts!: () => void;
  const fonts = new Promise<void>(resolve => { finishFonts = resolve; });
  const resources = new Map([["Editor", Promise.reject(new Error("offline"))], ["Fonts", fonts]]);
  await expect(prepareWorkspace(resources, "Workspace", render, report)).rejects.toThrow("offline");
  finishFonts();
  await fonts;
  expect(render).not.toHaveBeenCalled();
  expect(report).toHaveBeenCalledOnce();
});
