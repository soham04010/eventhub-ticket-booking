import axe from 'axe-core';
import { expect } from 'vitest';

/**
 * Runs axe-core accessibility audit on a rendered DOM container and fails on any violation.
 */
export async function expectNoAxeViolations(container: HTMLElement): Promise<void> {
  const results = await axe.run(container, {
    rules: {
      // jsdom does not compute visual layout/paint for color-contrast; verified in live browser
      'color-contrast': { enabled: false },
    },
  });

  if (results.violations.length > 0) {
    const summary = results.violations
      .map(
        (v) =>
          `${v.id} (${v.impact}): ${v.description} -> ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`
      )
      .join('\n');
    expect.fail(`Expected zero axe accessibility violations, found:\n${summary}`);
  }
}
