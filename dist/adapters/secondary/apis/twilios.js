"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
var _a;
Object.defineProperty(exports, "__esModule", { value: true });
exports.TwilioApi = void 0;
const twilio_1 = __importDefault(require("twilio"));
const twilio_2 = require("twilio");
const axios_1 = __importDefault(require("axios"));
//const twilioPhoneNumber = "+12564148796";
class TwilioApi {
    constructor() {
        _a.client = (0, twilio_1.default)(_a.accountSid, _a.authToken);
    }
}
exports.TwilioApi = TwilioApi;
_a = TwilioApi;
TwilioApi.urlCallback = process.env.SERVER_URL;
TwilioApi.accountSid = process.env.TWILIO_ACCOUNT_SID;
TwilioApi.authToken = process.env.TWILIO_AUTH_TOKEN;
TwilioApi.makeCall = async ({ to, from }) => {
    var _b;
    const call = await ((_b = _a.client) === null || _b === void 0 ? void 0 : _b.calls.create({
        url: `${_a.urlCallback}/call-initiation`,
        from,
        to,
    }));
    console.log(call === null || call === void 0 ? void 0 : call.status);
    return call;
};
TwilioApi.initCall = async (opts) => {
    console.log("Initiating call...");
    const twilioRes = new twilio_2.twiml.VoiceResponse();
    twilioRes.dial({
        record: "record-from-ringing-dual",
        recordingStatusCallback: `${_a.urlCallback}/recording-complete`,
    }, opts.dialWith); // Connect the call to the recipient's phone number
    return twilioRes.toString();
};
TwilioApi.downloadRecording = async (recordingUrl) => {
    const res = await (0, axios_1.default)({
        url: recordingUrl,
        method: "GET",
        responseType: "arraybuffer", // Important: Set the response type to 'arraybuffer' to handle binary data
        headers: {
            Authorization: `Basic ${Buffer.from(`${_a.accountSid}:${_a.authToken}`).toString("base64")}`,
        },
    });
    return res.data;
};
//# sourceMappingURL=twilios.js.map