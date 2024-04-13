"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.HandleCallEndingAction = void 0;
const gladia_1 = require("../adapters/secondary/apis/gladia/gladia");
const twilios_1 = require("../adapters/secondary/apis/twilios");
class HandleCallEndingAction {
    async execute(payload) {
        const { RecordingUrl } = payload;
        const requestBody = {
            audio_url: RecordingUrl,
            callback_url: `${process.env.SERVER_URL}/transcript-callback`,
        };
        const record = await twilios_1.TwilioApi.downloadRecording(RecordingUrl);
        const transcript = await gladia_1.GladiaApi.sendRecordForTranscription(requestBody);
        console.log(transcript);
    }
}
exports.HandleCallEndingAction = HandleCallEndingAction;
//# sourceMappingURL=handle-call-ending.js.map