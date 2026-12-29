import { Wrench } from 'lucide-vue-next';
import { BlueprintUI } from './BlueprintUI.js';

export const BlueprintHelperTool = {
  id: 'ui_widgets',
  label: 'UI Widgets',
  color: '#AB47BC',
  icon: Wrench,
  items: [
    ...BlueprintUI.items
  ]
};
