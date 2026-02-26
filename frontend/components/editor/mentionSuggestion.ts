import { ReactRenderer } from '@tiptap/react';
import tippy, { Instance as TippyInstance } from 'tippy.js';
import MentionList, { MentionListHandle } from './MentionList';

interface MentionItem {
  id: string;
  name: string;
  aliases?: string;
  role?: string;
}

export function createMentionSuggestion(getCharacters: () => MentionItem[]) {
  return {
    items: ({ query }: { query: string }): MentionItem[] => {
      const q = query.toLowerCase();
      return getCharacters().filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          (c.aliases && c.aliases.toLowerCase().includes(q))
      );
    },

    render: () => {
      let component: ReactRenderer<MentionListHandle, any>;
      let popup: TippyInstance[];

      return {
        onStart: (props: any) => {
          component = new ReactRenderer(MentionList, {
            props,
            editor: props.editor,
          });

          popup = tippy('body', {
            getReferenceClientRect: props.clientRect,
            appendTo: () => document.body,
            content: component.element,
            showOnCreate: true,
            interactive: true,
            trigger: 'manual',
            placement: 'bottom-start',
            theme: 'mention',
          });
        },

        onUpdate(props: any) {
          component.updateProps(props);
          popup[0].setProps({
            getReferenceClientRect: props.clientRect,
          });
        },

        onKeyDown(props: any) {
          if (props.event.key === 'Escape') {
            popup[0].hide();
            return true;
          }
          return component.ref?.onKeyDown(props) ?? false;
        },

        onExit() {
          popup[0].destroy();
          component.destroy();
        },
      };
    },
  };
}
