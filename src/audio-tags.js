import { parseContentRange, tokenizer } from '@tokenizer/range';
import { selectCover } from 'music-metadata';
import {
    createParser,
    flacParserLoader,
    matroskaParserLoader,
    mp4ParserLoader,
    mpegParserLoader,
    oggParserLoader,
} from 'music-metadata/parsers';

const CHUNK_SIZE = 65536;

// 只包含 previewableAudioExts 中的格式所需的解析器
const { parseFromTokenizer } = createParser([
    flacParserLoader,
    matroskaParserLoader,
    mp4ParserLoader,
    mpegParserLoader,
    oggParserLoader,
]);

/**
 * 通过 Range 请求按需读取音频文件的标签，只下载解析所需的部分
 * @param {String} url
 */
export const readAudioTags = async url => {
    const controller = new AbortController;
    const reader = await tokenizer({
        getResponse: async (method, [start, end]) => {
            const r = await fetch(url, {
                method,
                headers: { Range: `bytes=${start}-${end}` },
                // 避免等待 <audio> 正在写入的同一缓存
                cache: 'no-store',
                signal: controller.signal,
            });
            if (!r.ok) throw new Error(`Unexpected HTTP status ${r.status}.`);
            const size = parseInt(r.headers.get('Content-Length'));
            return {
                mimeType: r.headers.get('Content-Type'),
                // 反向代理可能会忽略 Range 并返回整个文件
                contentRange: r.status === 206
                    ? parseContentRange(r.headers.get('Content-Range'))
                    : { firstBytePosition: 0, lastBytePosition: size - 1, instanceLength: size },
                acceptPartialRequests: true,
                arrayBuffer: async () => new Uint8Array(await r.arrayBuffer()),
                body: () => r.body,
            };
        },
        abort: () => controller.abort(),
    }, {
        avoidHeadRequests: true,
        initialChunkSize: CHUNK_SIZE,
        minimumChunkSize: CHUNK_SIZE,
    });
    try {
        const { common } = await parseFromTokenizer(reader, {
            // 不拆分 AC/DC 这样的艺术家名称
            id3v23Separator: '',
            // WebM 的标签在音频数据之前，不需要读取整个文件
            skipPostHeaders: reader.fileInfo.mimeType?.endsWith('/webm'),
        });
        return {
            title: common.title,
            artist: common.artist,
            album: common.album,
            picture: selectCover(common.picture),
        };
    } finally {
        await reader.close();
    }
};
