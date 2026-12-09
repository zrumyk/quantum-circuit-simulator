import { CircuitEditor } from './CircuitEditor'
import { EditorToolbar } from './EditorToolbar'
import { GateInspector } from './GateInspector'
import { KeyboardHelp } from './KeyboardHelp'

/** The circuit section: tools, the selected gate, the editable circuit and the shortcuts. */
export function CircuitPanel() {
  return (
    <div className="flex flex-col gap-3">
      <EditorToolbar />
      <GateInspector />
      <div className="overflow-x-auto pb-2">
        <CircuitEditor />
      </div>
      <KeyboardHelp />
    </div>
  )
}
