import {
  createLazyDocgenMiddleware,
  type DocgenTypeScriptOptions,
} from 'storybook/internal/common';
import { logger } from 'storybook/internal/node-logger';
import type { DocgenMiddleware } from 'storybook/internal/types';

import { loadDocgenTypeScript } from '@storybook/component-meta-typescript';

import { SVELTE_DOCGEN_STORY_FILE_TEST_REGEXP } from './story-file.ts';

export type SvelteDocgenOptions = DocgenTypeScriptOptions;

/**
 * Owns one {@link SvelteComponentMetaManager} for the worker's lifetime: one svelte2tsx program per
 * tsconfig, kept across components and kept fresh by its file watching.
 */
export const createDocgenProvider = ({
  typeScriptSpecifier,
  ...programOptions
}: SvelteDocgenOptions = {}): DocgenMiddleware =>
  createLazyDocgenMiddleware({
    storyFileTest: SVELTE_DOCGEN_STORY_FILE_TEST_REGEXP,
    createManager: async () => {
      try {
        const typescript = await loadDocgenTypeScript(typeScriptSpecifier);
        const [{ SvelteComponentMetaManager }, { buildDocgenPayload }] = await Promise.all([
          import('./component-docgen/component-meta/svelte-project-manager.ts'),
          import('./component-docgen/build-docgen.ts'),
        ]);
        const componentMetaManager = new SvelteComponentMetaManager(typescript, programOptions);
        componentMetaManager.startWatching();
        return { componentMetaManager, buildDocgenPayload };
      } catch (error) {
        logger.warn(
          `Svelte docgen is unavailable: its engine could not be loaded. ${
            error instanceof Error ? error.message : String(error)
          }`
        );
        return undefined;
      }
    },
    extractBasic: async (input) => {
      const { buildBasicDocgen } = await import('./component-docgen/build-docgen.ts');
      return buildBasicDocgen(input);
    },
    extract: async (context, input) => context.buildDocgenPayload(input, context),
  });
