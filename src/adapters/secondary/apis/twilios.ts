import twilio, { Twilio } from "twilio";
import { twiml } from "twilio";
import axios from "axios";

//const twilioPhoneNumber = "+12564148796";

export class TwilioApi {
  static client: Twilio;
  static urlCallback = process.env.SERVER_URL;
  static accountSid = process.env.TWILIO_ACCOUNT_SID;
  static authToken = process.env.TWILIO_AUTH_TOKEN;
  constructor() {
    TwilioApi.client = twilio(TwilioApi.accountSid, TwilioApi.authToken);
  }

  static makeCall = async ({ to, from }: { from: string; to: string }) => {
    const call = await TwilioApi.client?.calls.create({
      url: `${TwilioApi.urlCallback}/call-initiation`,
      from,
      to,
    });
    console.log(call?.status);
    return call;
  };

  static initCall = async (opts: { dialWith: string }) => {
    console.log("Initiating call...");
    const twilioRes = new twiml.VoiceResponse();
    twilioRes.dial(
      {
        record: "record-from-ringing-dual",
        recordingStatusCallback: `${TwilioApi.urlCallback}/recording-complete`,
      },
      opts.dialWith
    ); // Connect the call to the recipient's phone number
    return twilioRes.toString();
  };

  static downloadRecording = async (recordingUrl: string): Promise<void> => {
    const res = await axios({
      url: recordingUrl,
      method: "GET",
      responseType: "arraybuffer", // Important: Set the response type to 'arraybuffer' to handle binary data
      headers: {
        Authorization: `Basic ${Buffer.from(
          `${TwilioApi.accountSid}:${TwilioApi.authToken}`
        ).toString("base64")}`,
      },
    });
    return res.data;
  };
}

export interface TwilioRecordingPayload {
  RecordingSource: string;
  RecordingTrack: string;
  RecordingSid: string;
  RecordingUrl: string;
  RecordingStatus: string;
  RecordingChannels: string;
  ErrorCode: string;
  CallSid: string;
  RecordingStartTime: string;
  AccountSid: string;
  RecordingDuration: string;
}
