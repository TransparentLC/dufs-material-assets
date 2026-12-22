import { createI18n } from 'petite-vue-i18n';
import en from './en.js';
import zhCN from './zh-CN.js';
import zhHK from './zh-HK.js';
import zhTW from './zh-TW.js';
import vi from './vi.js';

export default createI18n({
    legacy: false,
    locale: navigator.language,
    fallbackLocale: 'en',
    messages: {
        en,
        'zh-CN': zhCN,
        'zh-HK': { ...zhCN, ...zhHK },
        'zh-TW': { ...zhCN, ...zhHK, ...zhTW },
        vi,
    },
});
