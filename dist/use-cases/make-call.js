"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MakeCallAction = void 0;
const twilios_1 = require("../adapters/secondary/apis/twilios");
const me = "+33683555022";
//const gmth = "+33674735874";
const lily = "33682260060";
class MakeCallAction {
    async execute() {
        console.log("Call request has been received!");
        const call = await twilios_1.TwilioApi.makeCall({
            from: me,
            to: lily,
        });
        console.log(call.status);
    }
}
exports.MakeCallAction = MakeCallAction;
//# sourceMappingURL=make-call.js.map