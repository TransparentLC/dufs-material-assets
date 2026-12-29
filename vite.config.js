import childProcess from 'node:child_process';
import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import { createHtmlPlugin } from 'vite-plugin-html';
import vuetify from 'vite-plugin-vuetify';
import { visualizer } from 'rollup-plugin-visualizer';
import fs from 'node:fs';

const __IS_PROD__ = process.env.NODE_ENV === 'production';

// https://vitejs.dev/config/
export default defineConfig({
    plugins: [
        vue(),
        vuetify({
            autoImport: true,
        }),
        createHtmlPlugin({
            minify: {
                collapseWhitespace: true,
                collapseBooleanAttributes: true,
                decodeEntities: true,
                removeComments: true,
                removeAttributeQuotes: false,
                removeRedundantAttributes: true,
                removeScriptTypeAttributes: true,
                removeStyleLinkTypeAttributes: true,
                removeEmptyAttributes: true,
                useShortDoctype: true,
                processConditionalComments: true,
                sortAttributes: true,
                sortClassName: true,
                minifyCSS: true,
                minifyJS: true,
                minifyURLs: false,
            },
            inject: {
                data: {
                    DUFS_EMBED_FILENAME: process.env.DUFS_EMBED_FILENAME,
                    injectScript: `
                        <script>
                            window.__DUFS_PREFIX__ = '${__IS_PROD__ ? '__ASSETS_PREFIX__' : '/prefix/__dufs_v0.0.0__/'}';
                            ${__IS_PROD__ ? `window.__INITIAL_DATA__ = JSON.parse((e => Uint8Array.fromBase64 ? (new TextDecoder).decode(Uint8Array.fromBase64(e)) : decodeURIComponent(escape(atob(e))))("__INDEX_DATA__"));` : ''}
                        </script>
                    `,
                },
            },
        }),
    ],
    css: {
        transformer: 'lightningcss',
    },
    experimental: {
        // 资源的实际路径前缀由 dufs 决定，动态加载的文件需要使用相对路径
        renderBuiltUrl: (_, { hostType }) => hostType === 'js' ? { relative: true } : undefined,
    },
    build: {
        chunkSizeWarningLimit: Infinity,
        minify: 'oxc',
        cssMinify: 'lightningcss',
        rollupOptions: {
            plugins: [
                visualizer({
                    gzipSize: true,
                    brotliSize: true,
                }),
            ],
            ...(process.env.DUFS_EMBED_FILENAME ? {
                output: {
                    // 嵌入 dufs 时只会复制 index.js，因此不能拆分出其他文件
                    codeSplitting: false,
                    entryFileNames: 'index.js',
                    assetFileNames: '[name][extname]',
                },
            } : {}),
        },
    },
    define: {
        __IS_PROD__,
        __COMMIT_HASH__: `"${childProcess.execSync('git rev-parse HEAD').toString().trim()}"`,
        __COMMIT_TIME__: `"${(new Date(parseInt(childProcess.execSync('git log -1 --format="%at"').toString().trim(), 10) * 1000)).toISOString()}"`,
        __VUE_VERSION__: `"Vue ${JSON.parse(fs.readFileSync('./node_modules/vue/package.json', {encoding: 'utf-8'})).version}"`,
        __VITE_VERSION__: `"Vite ${JSON.parse(fs.readFileSync('./node_modules/vite/package.json', {encoding: 'utf-8'})).version}"`,
        __VUETIFY_VERSION__: `"Vuetify ${JSON.parse(fs.readFileSync('./node_modules/vuetify/package.json', {encoding: 'utf-8'})).version}"`,
    },
    server: {
        proxy: {
            '^/prefix/.+\..+?$': 'http://localhost:5000',
        },
    },
});
