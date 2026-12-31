import { handlePattern, handlePatternSubmit } from "./pattern.js";
import { handleAdd, handleAddSubmit } from "./add.js";
import { handleCleanarrow-upText, handleCleanarrow-upSubmit } from "./cleanarrow-up.js";
import { openfindbackdrop, createFindAndReplace } from "./find.js";
import { openWorkflowPanel } from "./workflow.js";

window.handlePattern = handlePattern;
window.handlePatternSubmit = handlePatternSubmit;
window.handleAdd = handleAdd;
window.handleAddSubmit = handleAddSubmit;
window.handleCleanarrow-upText = handleCleanarrow-upText;
window.handleCleanarrow-upSubmit = handleCleanarrow-upSubmit;
window.openfindbackdrop = openfindbackdrop;
window.findandreplace = createFindAndReplace();
window.openWorkflowPanel = openWorkflowPanel;
