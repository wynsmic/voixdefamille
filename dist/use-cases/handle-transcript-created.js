"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.HandleTranscriptCreated = void 0;
const record_1 = require("../application/service/record");
class HandleTranscriptCreated {
    async execute(body) {
        if (body.event === "transcription.success") {
            await (0, record_1.saveTranscriptionToFile)(body);
        }
        else {
            console.error(body.error);
        }
    }
}
exports.HandleTranscriptCreated = HandleTranscriptCreated;
//# sourceMappingURL=handle-transcript-created.js.map