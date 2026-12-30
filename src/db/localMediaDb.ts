import Dexie, { type Table } from 'dexie';

export interface CachedTtsClip {
  cacheKey: string;
  mimeType: string;
  blob: Blob;
  createdAt: number;
}

export interface ParentVoiceClip {
  audioKey: string;
  labelEl: string;
  mimeType: string;
  blob: Blob;
  recordedAt: number;
}

class LocalMediaDatabase extends Dexie {
  ttsCache!: Table<CachedTtsClip, string>;
  parentVoices!: Table<ParentVoiceClip, string>;

  constructor() {
    super('mikros_skakistis_media_v1');
    this.version(1).stores({
      ttsCache: 'cacheKey, createdAt',
      parentVoices: 'audioKey, recordedAt',
    });
  }
}

export const localMediaDb = new LocalMediaDatabase();
