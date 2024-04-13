"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ProvideCallInstructionAction = void 0;
const twilios_1 = require("../adapters/secondary/apis/twilios");
const me = "+33683555022";
class ProvideCallInstructionAction {
    async execute() {
        console.log("Initiating call...");
        return twilios_1.TwilioApi.initCall({ dialWith: me });
    }
}
exports.ProvideCallInstructionAction = ProvideCallInstructionAction;
//# sourceMappingURL=provide-call-instructions.js.map