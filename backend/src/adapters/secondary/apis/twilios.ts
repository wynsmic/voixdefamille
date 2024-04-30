import twilio from "twilio";
import { twiml } from "twilio";
import axios from "axios";
import { Call } from "../../../domain/entities/call";

//const twilioPhoneNumber = "+12564148796";

export class TwilioApi {
  static makeCall = async (call: Call) => {
    const client = twilio(
      process.env.TWILIO_ACCOUNT_SID,
      process.env.TWILIO_AUTH_TOKEN
    );
    const callRes = await client?.calls.create({
      url: `${process.env.SERVER_URL}/calls/call-initiation`,
      from: call.getFrom().getPhone(),
      to: call.getTo().getPhone(),
      statusCallback: `${process.env.SERVER_URL}/calls/status-callback`,
      statusCallbackMethod: 'POST',
    });
    return callRes;
  };

  static initCall = (opts: { dialWith: string }) => {
    const twilioRes = new twiml.VoiceResponse();
    twilioRes.dial(
      {
        record: "record-from-ringing-dual",
        recordingStatusCallback: `${process.env.SERVER_URL}/calls/recording-complete`,
      },
      opts.dialWith
    ); // Connect the call to the recipient's phone number
    return twilioRes.toString();
  };

  static downloadRecording = async (recordingUrl: string) => {
    const res = await axios<void, { data: NodeJS.ArrayBufferView }>({
      url: recordingUrl,
      method: "GET",
      responseType: "arraybuffer", // Important: Set the response type to 'arraybuffer' to handle binary data
      headers: {
        Authorization: `Basic ${Buffer.from(
          `${process.env.TWILIO_ACCOUNT_SID}:${process.env.TWILIO_AUTH_TOKEN}`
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
