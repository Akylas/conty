import NSQLDatabase from '@shared/db/NSQLDatabase';
import SqlQuery from 'kiss-orm/dist/Queries/SqlQuery';
import type { TranscriptionSegment } from '@nativescript-community/speech-transcription';

const sql = SqlQuery.createFromTemplateString;

export interface Transcript {
    packId: string;
    /** file name of the audio, inside the pack assets folder */
    audio: string;
    language?: string;
    segments: TranscriptionSegment[];
}

interface TranscriptRow extends Omit<Transcript, 'segments'> {
    segments: string;
}

export class TranscriptRepository {
    constructor(public database: NSQLDatabase) {}

    async createTables() {
        await this.database.query(sql`
        CREATE TABLE IF NOT EXISTS "Transcript" (
            packId TEXT NOT NULL,
            audio TEXT NOT NULL,
            language TEXT,
            segments TEXT NOT NULL,
            PRIMARY KEY (packId, audio)
        );
        `);
    }

    async getTranscript(packId: string, audio: string): Promise<Transcript | undefined> {
        const rows: TranscriptRow[] = await this.database.query(sql`SELECT * FROM Transcript WHERE packId = ${packId} AND audio = ${audio}`);
        return rows[0] && { ...rows[0], segments: JSON.parse(rows[0].segments) };
    }

    /** only finished transcripts are stored */
    async saveTranscript({ audio, language, packId, segments }: Transcript) {
        await this.database.insertAndGet(sql`
        INSERT OR REPLACE INTO Transcript (packId, audio, language, segments)
        VALUES (${packId}, ${audio}, ${language ?? null}, ${JSON.stringify(segments)})
        `);
    }

    async deleteTranscripts(packId: string) {
        await this.database.insertAndGet(sql`DELETE FROM Transcript WHERE packId = ${packId}`);
    }
}
