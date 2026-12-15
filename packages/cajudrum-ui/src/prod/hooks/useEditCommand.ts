import { useCallback, useContext } from 'react';
import { CajuDrumContext } from '../components/CajuDrumViewer.js';
import type { EditCommand } from 'cajudrum-core/types';


export type EditFunction = (command:EditCommand) => void


export function useEditCommand(): EditFunction {
  const cajuDrum = useContext(CajuDrumContext);
  return useCallback((command:EditCommand) => cajuDrum.edit(command), []);
}
