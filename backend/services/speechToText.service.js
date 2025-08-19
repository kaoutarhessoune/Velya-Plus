import { v1p1beta1 as speech } from '@google-cloud/speech';
import ffmpeg from 'fluent-ffmpeg';
import { PassThrough } from 'stream';

class SpeechToTextService {
  constructor() {
    this.client = new speech.SpeechClient();
  }

  async transcribeAudio(audioBuffer, mimeType, language) {
    const encodingMap = {
      'audio/ogg; codecs=opus': 'OGG_OPUS',
      'audio/mpeg': 'MP3',
      'audio/wav': 'LINEAR16'
    };

    const languageMap = {
      english: 'en-US',
      french: 'fr-FR',
      arabic: 'ar-MA',
      darija: 'ar-MA'
    };

    const config = {
      encoding: encodingMap[mimeType] || 'OGG_OPUS',
      sampleRateHertz: 16000,
      languageCode: languageMap[language] || 'fr-FR',
      model: 'default'
    };

    const audio = {
      content: audioBuffer.toString('base64'),
    };

    const request = {
      config,
      audio,
    };

    try {
      const [response] = await this.client.recognize(request);
      return response.results
        .map(result => result.alternatives[0].transcript)
        .join('\n');
    } catch (error) {
      console.error('Speech recognition error:', error);
      return null;
    }
  }

  convertOpusToWav(opusBuffer) {
    return new Promise((resolve, reject) => {
      const convertedBuffer = [];
      const stream = new PassThrough();
      
      stream.end(opusBuffer);
      
      ffmpeg(stream)
        .inputFormat('ogg')
        .audioCodec('pcm_s16le')
        .audioFrequency(16000)
        .audioChannels(1)
        .format('wav')
        .on('error', reject)
        .on('end', () => resolve(Buffer.concat(convertedBuffer)))
        .on('data', chunk => convertedBuffer.push(chunk))
        .run();
    });
  }
}

export default new SpeechToTextService();