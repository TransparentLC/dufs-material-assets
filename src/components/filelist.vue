<template>
    <Teleport to="#app-bar-append">
        <v-menu
            activator="#upload-btn"
            v-model="uploadlistMenu"
            open-delay="0"
            open-on-focus
            open-on-hover
            :close-on-content-click="false"
        >
            <template v-slot:activator="{ props: menu }">
                <v-tooltip
                    v-if="filelist.allow_upload"
                    :text="t('titleUploadFile')"
                >
                    <template v-slot:activator="{ props: tooltip }">
                        <v-btn
                            id="upload-btn"
                            v-bind="mergeProps(menu, tooltip)"
                            variant="text"
                            icon="$mdiUpload"
                            @mousedown="uploadFilesDown"
                            @mouseup="uploadFilesUp"
                            @touchstart="e => e.preventDefault() || uploadFilesDown()"
                            @touchend="e => e.preventDefault() || uploadFilesUp()"
                        >
                            <v-badge
                                v-if="uploadlist.filter(e => !e.uploaded && !e.aborted && !e.fail).length"
                                :content="uploadlist.filter(e => !e.uploaded && !e.aborted && !e.fail).length"
                            >
                                <v-icon icon="$mdiUpload"></v-icon>
                            </v-badge>
                            <v-icon v-else icon="$mdiUpload"></v-icon>
                        </v-btn>
                        <input
                            id="upload"
                            class="d-none"
                            type="file"
                            multiple
                            @change="e => uploadFilesSelectResolve(e.target.files)"
                        >
                    </template>
                </v-tooltip>
            </template>
            <v-list
                v-show="uploadlist.length"
                lines="two"
                item-props
                width="min(480px, calc(100vw - 24px))"
                max-height="540"
            >
                <v-list-item v-for="e, i in uploadlist" v-ripple>
                    <template v-slot:prepend>
                        <v-avatar :color="getColorFromExt(getExt(e.file.name))">
                            <v-icon
                                color="white"
                                :icon="getIconFromExt(getExt(e.file.name))"
                                class="flex-shrink-0"
                            ></v-icon>
                        </v-avatar>
                    </template>
                    <v-list-item-title>
                        <span :title="e.file.name">{{ e.file.name }}</span>
                    </v-list-item-title>
                    <v-list-item-subtitle style="opacity:1">
                        <span v-if="e.uploaded" class="text-success">{{ t('dialogUploadSucceed') }}</span>
                        <span v-else-if="e.fail" class="text-error">{{ t(e.fail) }}</span>
                        <span v-else-if="!e.xhr" style="opacity:var(--v-list-item-subtitle-opacity, var(--v-medium-emphasis-opacity))">{{ t('dialogUploadPending') }}</span>
                        <template v-else>
                            <span v-if="display.smAndUp.value" style="opacity:var(--v-list-item-subtitle-opacity, var(--v-medium-emphasis-opacity))">{{ formatSize(e.loaded) }} / {{ formatSize(e.file.size) }} | {{ `${Math.round(e.loaded / e.file.size * 1e4) / 1e2}%` }} | {{ formatSize(Math.round(e.speed)) }}/s</span>
                            <span v-else style="opacity:var(--v-list-item-subtitle-opacity, var(--v-medium-emphasis-opacity))">{{ formatSize(e.loaded) }} / {{ formatSize(e.file.size) }}</span>
                            <v-progress-linear
                                :model-value="e.loaded / e.file.size * 100"
                                color="primary"
                                rounded
                            ></v-progress-linear>
                        </template>
                    </v-list-item-subtitle>
                    <template v-slot:append>
                        <v-btn
                            color="grey"
                            icon="$mdiClose"
                            variant="text"
                            class="ml-4"
                            @click="() => {
                                if (!e.uploaded) {
                                    e.aborted = true;
                                    if (e.xhr) e.xhr.abort();
                                }
                                uploadlist.splice(i, 1);
                            }"
                        ></v-btn>
                    </template>
                </v-list-item>
            </v-list>
        </v-menu>
        <v-tooltip
            v-if="filelist.allow_archive"
            :text="t('titleDownloadArchive')"
        >
            <template v-slot:activator="{ props }">
                <v-btn
                    v-bind="props"
                    variant="text"
                    icon="$mdiFolderDownload"
                    :href="currentPath + '?zip'"
                    download
                ></v-btn>
            </template>
        </v-tooltip>
        <v-tooltip
            v-if="filelist.allow_upload"
            :text="t('titleCreateFolder')"
        >
            <template v-slot:activator="{ props }">
                <v-btn
                    v-bind="props"
                    variant="text"
                    icon="$mdiFolderPlus"
                    @click="createFolder"
                ></v-btn>
            </template>
        </v-tooltip>
        <v-tooltip
            v-if="filelist.allow_upload"
            :text="t('titleCreateFile')"
        >
            <template v-slot:activator="{ props }">
                <v-btn
                    v-bind="props"
                    variant="text"
                    icon="$mdiFileDocumentPlus"
                    @click="createFile"
                ></v-btn>
            </template>
        </v-tooltip>

        <v-tooltip
            v-if="filelist.auth"
            :text="filelist.user ? t('titleLogout', [filelist.user]) : t('titleLogin')"
        >
            <template v-slot:activator="{ props }">
                <v-btn
                    v-bind="props"
                    variant="text"
                    :icon="filelist.user ? '$mdiLogout' : '$mdiLogin'"
                    @click="filelist.user ? logout() : login()"
                ></v-btn>
            </template>
        </v-tooltip>
    </Teleport>

    <v-card class="my-4" :style="glassmorphism.filelist">
        <div class="d-flex flex-column flex-sm-row align-sm-center">
            <v-breadcrumbs :items="breadcrumb" class="flex-grow-1 overflow-x-auto my-0 py-2 py-sm-4">
                <template v-slot:divider>
                    <v-icon icon="$mdiChevronRight"></v-icon>
                </template>
                <template v-slot:prepend>
                    <v-btn
                        variant="text"
                        icon="$mdiHome"
                        density="comfortable"
                        :to="pathPrefix"
                        :active="false"
                    ></v-btn>
                    <v-btn
                        variant="text"
                        icon="$mdiTrayArrowUp"
                        density="comfortable"
                        :to="breadcrumb.length > 1 ? breadcrumb[breadcrumb.length - 2].href : pathPrefix"
                        :disabled="!breadcrumb.length"
                        :active="false"
                    ></v-btn>
                    <v-btn
                        variant="text"
                        icon="$mdiRefresh"
                        density="comfortable"
                        @click="updateFilelist(true).then(() => $toast.success(t('toastRefreshSuccess')))"
                    ></v-btn>
                    <div class="mx-1"></div>
                </template>
                <template v-slot:title="{ item }">
                    <v-breadcrumbs-item
                        :to="item.href"
                        active-color="primary"
                        exact
                        class="text-no-wrap px-0"
                    >{{ item.title }}</v-breadcrumbs-item>
                </template>
            </v-breadcrumbs>
            <div
                v-if="filelist.allow_search"
                class="flex-shrink-0 px-3 py-2 py-sm-4"
                :style="{
                    width: (
                        display.mdAndUp.value
                            ? '320px'
                            : (display.smAndUp.value ? '240px' : '100%')
                    ),
                }"
            >
                <v-text-field
                    v-model="search"
                    density="compact"
                    variant="outlined"
                    color="primary"
                    single-line
                    hide-details
                    :label="t('headerSearch')"
                    :append-inner-icon="search ? '$mdiCloseCircle' : '$mdiMagnify'"
                    @click:append-inner="search = ''"
                ></v-text-field>
            </div>
        </div>

        <v-skeleton-loader
            :loading="filelistSkeleton"
            type="table-tbody"
            style="background-color:transparent"
        >
            <v-table
                class="w-100"
                :class="{'overflow-x-auto': display.xs.value}"
                style="font-size:1rem;background-color:transparent"
            >
                <thead>
                    <tr class="text-medium-emphasis">
                        <th class="w-100">
                            <span
                                style="cursor:pointer"
                                @click="
                                    sortColumn === 'name'
                                        ? (
                                            sortOrderDesc
                                            ? (sortColumn = '')
                                            : (sortOrderDesc = true)
                                        )
                                        : (sortColumn = 'name', sortOrderDesc = false)
                                "
                            >
                                {{ t('headerName') }}
                                <v-icon
                                    v-if="sortColumn === 'name'"
                                    :icon="sortOrderDesc ? '$mdiSortAlphabeticalDescending' : '$mdiSortAlphabeticalAscending'"
                                    color="grey"
                                    size="small"
                                ></v-icon>
                            </span>
                        </th>
                        <th class="text-no-wrap text-right">
                            <span
                                style="cursor:pointer"
                                @click="
                                    sortColumn === 'mtime'
                                        ? (
                                            sortOrderDesc
                                            ? (sortColumn = '')
                                            : (sortOrderDesc = true)
                                        )
                                        : (sortColumn = 'mtime', sortOrderDesc = false)
                                "
                            >
                            {{ t('headerLastModified') }}
                                <v-icon
                                    v-if="sortColumn === 'mtime'"
                                    :icon="sortOrderDesc ? '$mdiSortClockDescending' : '$mdiSortClockAscending'"
                                    color="grey"
                                    size="small"
                                ></v-icon>
                            </span>
                        </th>
                        <th class="text-no-wrap text-right">
                            <span
                                style="cursor:pointer"
                                @click="
                                    sortColumn === 'size'
                                        ? (
                                            sortOrderDesc
                                            ? (sortColumn = '')
                                            : (sortOrderDesc = true)
                                        )
                                        : (sortColumn = 'size', sortOrderDesc = false)
                                "
                            >
                                {{ t('headerSize') }}
                                <v-icon
                                    v-if="sortColumn === 'size'"
                                    :icon="sortOrderDesc ? '$mdiSortNumericDescending' : '$mdiSortNumericAscending'"
                                    color="grey"
                                    size="small"
                                ></v-icon>
                            </span>
                        </th>
                        <th class="text-no-wrap text-right">{{ t('headerActions') }}</th>
                    </tr>
                </thead>
                <tbody>
                    <tr
                        v-for="p in filelistPathsSorted.slice((filelistPage - 1) * filelistPageSize, filelistPage * filelistPageSize)"
                        :key="p.fullpath"
                        v-ripple
                    >
                        <td>
                            <div
                                class="d-flex align-center"
                                :style="{'min-width': display.width.value < 768 ? 'min(1080px, calc(100vw - 64px))' : null}"
                            >
                                <v-icon
                                    :color="p.is_dir ? 'primary' : getColorFromExt(p.ext)"
                                    :icon="p.is_dir ? '$mdiFolder' : getIconFromExt(p.ext)"
                                    class="mr-2 flex-shrink-0"
                                ></v-icon>
                                <router-link
                                    v-if="p.is_dir"
                                    :to="p.fullpath + '/'"
                                    class="text-decoration-none"
                                    style="color:inherit;overflow-wrap:anywhere"
                                >{{ p.name }}</router-link>
                                <a
                                    v-else
                                    :href="p.fullpath"
                                    class="text-decoration-none"
                                    style="color:inherit;overflow-wrap:anywhere"
                                    @click="e => filenameClickPreview(p, e)"
                                >{{ p.name }}</a>
                                <v-icon
                                    v-if="p.is_symlink"
                                    icon="$mdiLinkVariant"
                                    color="grey"
                                    size="x-small"
                                    class="ml-1"
                                ></v-icon>
                            </div>
                        </td>
                        <td class="text-no-wrap text-right">{{ formatTimestamp(p.mtime) }}</td>
                        <td class="text-no-wrap text-right">{{ p.is_dir ? t('headerSizeSubdirectoryItems', [p.size > 999 ? '>999' : p.size], p.size) : formatSize(p.size) }}</td>
                        <td class="text-no-wrap text-right">
                            <template v-if="!p.is_dir">
                                <v-tooltip
                                    v-if="previewableImageExts.has(p.ext)"
                                    :text="t('actionViewImage')"
                                >
                                    <template v-slot:activator="{ props }">
                                        <v-btn
                                            v-bind="props"
                                            variant="plain"
                                            icon="$mdiImageSearch"
                                            density="comfortable"
                                            @click="previewDialog = true; previewMode = 'image'; previewItem = p"
                                        ></v-btn>
                                    </template>
                                </v-tooltip>
                                <v-tooltip
                                    v-if="previewableVideoExts.has(p.ext)"
                                    :text="t('actionPlayVideo')"
                                >
                                    <template v-slot:activator="{ props }">
                                        <v-btn
                                            v-bind="props"
                                            variant="plain"
                                            icon="$mdiVideo"
                                            density="comfortable"
                                            @click="previewDialog = true; previewMode = 'video'; previewItem = p; updateVideoSubtitles(p)"
                                        ></v-btn>
                                    </template>
                                </v-tooltip>
                                <v-tooltip
                                    v-if="previewableAudioExts.has(p.ext)"
                                    :text="t('actionPlayAudio')"
                                >
                                    <template v-slot:activator="{ props }">
                                        <v-btn
                                            v-bind="props"
                                            variant="plain"
                                            icon="$mdiDiscPlayer"
                                            density="comfortable"
                                            @click="previewDialog = true; previewMode = 'audio'; previewItem = p; updateAudioTags(p); previewAudioDuration = 0"
                                        ></v-btn>
                                    </template>
                                </v-tooltip>
                                <v-tooltip
                                    v-if="p.ext === 'pdf'"
                                    :text="t('actionViewFile')"
                                >
                                    <template v-slot:activator="{ props }">
                                        <v-btn
                                            v-bind="props"
                                            variant="plain"
                                            icon="$mdiFileSearch"
                                            density="comfortable"
                                            @click="previewDialog = true; previewMode = 'pdf'; previewItem = p"
                                        ></v-btn>
                                    </template>
                                </v-tooltip>
                                <v-tooltip
                                    v-if="previewableOfficeExts.has(p.ext) && p.size <= 10485760 && !isLocal && externalViewer"
                                    :text="t('actionViewOffice')"
                                >
                                    <template v-slot:activator="{ props }">
                                        <v-btn
                                            v-bind="props"
                                            variant="plain"
                                            icon="$mdiFileSearch"
                                            density="comfortable"
                                            @click="previewDialog = true; previewMode = 'office'; previewItem = p"
                                        ></v-btn>
                                    </template>
                                </v-tooltip>
                                <v-tooltip
                                    v-if="previewableDrawioExts.has(p.ext) && !isLocal && externalViewer"
                                    :text="t('actionViewDrawio')"
                                >
                                    <template v-slot:activator="{ props }">
                                        <v-btn
                                            v-bind="props"
                                            variant="plain"
                                            icon="$mdiFileSearch"
                                            density="comfortable"
                                            @click="previewDialog = true; previewMode = 'drawio'; previewItem = p"
                                        ></v-btn>
                                    </template>
                                </v-tooltip>
                                <v-tooltip
                                    v-if="previewablePhotopeaExts.has(p.ext) && externalViewer"
                                    :text="t('actionViewPhotopea')"
                                >
                                    <template v-slot:activator="{ props }">
                                        <v-btn
                                            v-bind="props"
                                            variant="plain"
                                            icon="$mdiLayersSearch"
                                            density="comfortable"
                                            @click="previewDialog = true; previewMode = 'photopea'; previewItem = p"
                                        ></v-btn>
                                    </template>
                                </v-tooltip>
                                <v-tooltip
                                    v-if="
                                        previewableTextFilenames.has(p.filename.toLowerCase())
                                        || previewableTextExts.has(p.ext)
                                        || codeLanguageTable[p.ext]
                                    "
                                    :text="t('actionViewFile')"
                                >
                                    <template v-slot:activator="{ props }">
                                        <v-btn
                                            v-bind="props"
                                            variant="plain"
                                            icon="$mdiFileSearch"
                                            density="comfortable"
                                            @click="previewDialog = true; previewMode = 'text'; previewItem = p; previewContent = ''; updatePreviewContent()"
                                        ></v-btn>
                                    </template>
                                </v-tooltip>
                                <v-tooltip
                                    v-if="previewableFontExts.has(p.ext)"
                                    :text="t('actionViewFile')"
                                >
                                    <template v-slot:activator="{ props }">
                                        <v-btn
                                            v-bind="props"
                                            variant="plain"
                                            icon="$mdiFileSearch"
                                            density="comfortable"
                                            @click="previewDialog = true; previewMode = 'font'; previewItem = p"
                                        ></v-btn>
                                    </template>
                                </v-tooltip>
                            </template>

                            <v-tooltip
                                v-if="p.is_dir && filelist.allow_archive"
                                :text="t('actionDownloadArchive')"
                            >
                                <template v-slot:activator="{ props }">
                                    <v-btn
                                        v-bind="props"
                                        variant="plain"
                                        icon="$mdiFolderDownload"
                                        density="comfortable"
                                        :href="currentPath + encodeURIComponent(p.name).replaceAll('%2F', '/') + '/?zip'"
                                        :download="p.filename + '.zip'"
                                    ></v-btn>
                                </template>
                            </v-tooltip>
                            <v-tooltip
                                v-if="!p.is_dir"
                                :text="t('actionDownloadFile')"
                            >
                                <template v-slot:activator="{ props }">
                                    <v-btn
                                        v-bind="props"
                                        variant="plain"
                                        icon="$mdiDownload"
                                        density="comfortable"
                                        :href="currentPath + encodeURIComponent(p.name).replaceAll('%2F', '/')"
                                        :download="p.filename"
                                    ></v-btn>
                                </template>
                            </v-tooltip>

                            <v-menu v-if="!p.is_dir || (p.is_dir && filelist.allow_archive)">
                                <template v-slot:activator="{ props }">
                                    <v-btn
                                        v-bind="props"
                                        variant="plain"
                                        icon="$mdiDotsHorizontal"
                                        density="comfortable"
                                    ></v-btn>
                                </template>
                                <v-list density="compact">
                                    <v-list-item
                                        v-if="!p.is_dir"
                                        :title="t('actionDownloadFile')"
                                        prepend-icon="$mdiDownload"
                                        :href="currentPath + encodeURIComponent(p.name).replaceAll('%2F', '/')"
                                        :download="p.filename"
                                    ></v-list-item>
                                    <v-list-item
                                        v-if="p.is_dir && filelist.allow_archive"
                                        :title="t('actionDownloadArchive')"
                                        prepend-icon="$mdiFolderDownload"
                                        :href="currentPath + encodeURIComponent(p.name).replaceAll('%2F', '/') + '/?zip'"
                                        :download="p.filename + '.zip'"
                                    ></v-list-item>
                                    <v-list-item
                                        v-if="((p.is_dir && filelist.allow_archive) || !p.is_dir) && filelist.user"
                                        :title="t('actionCopyLinkWithToken')"
                                        prepend-icon="$mdiLinkVariant"
                                        @click="copyLinkWithToken(p)"
                                    ></v-list-item>
                                    <v-list-item
                                        v-if="(p.is_dir && filelist.allow_archive) || !p.is_dir"
                                        :title="t('actionAria2')"
                                        prepend-icon="$mdiDownloadNetworkOutline"
                                        @click="aria2Dialog = true; aria2Item = p; aria2Filename = p.filename + (p.is_dir ? '.zip' : '')"
                                    ></v-list-item>
                                    <template v-if="!p.is_dir">
                                        <v-list-item
                                            v-if="previewableImageExts.has(p.ext)"
                                            :title="t('actionPlayVideo')"
                                            prepend-icon="$mdiImageSearch"
                                            @click="previewDialog = true; previewMode = 'image'; previewItem = p"
                                        ></v-list-item>
                                        <v-list-item
                                            v-if="previewableVideoExts.has(p.ext)"
                                            :title="t('actionPlayVideo')"
                                            prepend-icon="$mdiVideo"
                                            @click="previewDialog = true; previewMode = 'video'; previewItem = p; updateVideoSubtitles(p)"
                                        ></v-list-item>
                                        <v-list-item
                                            v-if="previewableAudioExts.has(p.ext)"
                                            :title="t('actionPlayAudio')"
                                            prepend-icon="$mdiDiscPlayer"
                                            @click="previewDialog = true; previewMode = 'audio'; previewItem = p; updateAudioTags(p); previewAudioDuration = 0"
                                        ></v-list-item>
                                        <v-list-item
                                            v-if="p.ext === 'pdf'"
                                            :title="t('actionViewFile')"
                                            prepend-icon="$mdiFileSearch"
                                            @click="previewDialog = true; previewMode = 'pdf'; previewItem = p"
                                        ></v-list-item>
                                        <v-list-item
                                            v-if="previewableOfficeExts.has(p.ext) && p.size <= 10485760 && !isLocal && externalViewer"
                                            :title="t('actionViewOffice')"
                                            prepend-icon="$mdiFileSearch"
                                            @click="previewDialog = true; previewMode = 'office'; previewItem = p"
                                        ></v-list-item>
                                        <v-list-item
                                            v-if="previewableDrawioExts.has(p.ext) && !isLocal && externalViewer"
                                            :title="t('actionViewDrawio')"
                                            prepend-icon="$mdiFileSearch"
                                            @click="previewDialog = true; previewMode = 'drawio'; previewItem = p"
                                        ></v-list-item>
                                        <v-list-item
                                            v-if="previewablePhotopeaExts.has(p.ext) && externalViewer"
                                            :title="t('actionViewPhotopea')"
                                            prepend-icon="$mdiLayersSearch"
                                            @click="previewDialog = true; previewMode = 'photopea'; previewItem = p"
                                        ></v-list-item>
                                        <v-list-item
                                            v-if="
                                                previewableTextFilenames.has(p.filename.toLowerCase())
                                                || previewableTextExts.has(p.ext)
                                                || codeLanguageTable[p.ext]
                                            "
                                            :title="t('actionViewFile')"
                                            prepend-icon="$mdiFileSearch"
                                            @click="previewDialog = true; previewMode = 'text'; previewItem = p; previewContent = ''; updatePreviewContent()"
                                        ></v-list-item>
                                        <v-list-item
                                            v-if="previewableFontExts.has(p.ext)"
                                            :title="t('actionViewFile')"
                                            prepend-icon="$mdiFileSearch"
                                            @click="previewDialog = true; previewMode = 'font'; previewItem = p"
                                        ></v-list-item>
                                    </template>

                                    <v-divider v-if="filelist.allow_delete"></v-divider>

                                    <v-list-item
                                        v-if="
                                            filelist.allow_upload
                                            && filelist.allow_delete
                                            && !p.is_dir
                                            && p.size < 1048576
                                            && (
                                                previewableTextFilenames.has(p.filename.toLowerCase())
                                                || previewableTextExts.has(p.ext)
                                                || codeLanguageTable[p.ext]
                                            )
                                        "
                                        :disabled="!(p.allow_upload && p.allow_delete)"
                                        :title="t((p.allow_upload && p.allow_delete) ? 'actionEditFile' : 'actionEditFileReadonly')"
                                        prepend-icon="$mdiFileDocumentEdit"
                                        @click="editDialog = true; editItem = p; editContent = ''; updateEditContent()"
                                    ></v-list-item>
                                    <v-list-item
                                        v-if="filelist.allow_delete"
                                        :disabled="!(p.allow_upload && p.allow_delete)"
                                        :title="t(
                                            (p.allow_upload && p.allow_delete)
                                                ? 'actionMove'
                                                : (
                                                    p.readonly_descendant
                                                        ? 'actionReadonlyDescendant'
                                                        : (p.is_dir ? 'actionMoveFolderReadonly' : 'actionMoveFileReadonly')
                                                )
                                        )"
                                        prepend-icon="$mdiFileMove"
                                        @click="moveFile(p)"
                                    ></v-list-item>
                                    <v-list-item
                                        v-if="filelist.allow_delete"
                                        :disabled="!p.allow_delete"
                                        :title="t(
                                            p.allow_delete
                                                ? (p.is_dir ? 'actionDeleteFolder' : 'actionDeleteFile')
                                                : (
                                                    p.readonly_descendant
                                                        ? 'actionReadonlyDescendant'
                                                        : (p.is_dir ? 'actionDeleteFolderReadonly' : 'actionDeleteFileReadonly')
                                                )
                                        )"
                                        prepend-icon="$mdiDeleteForever"
                                        @click="deleteFile(p)"
                                    ></v-list-item>
                                </v-list>
                            </v-menu>
                        </td>
                    </tr>
                </tbody>
            </v-table>
            <div
                v-if="!filelistPathsSorted.length"
                class="d-flex flex-column justify-center align-center px-4 py-16 text-disabled text-center"
            >
                <v-icon icon="$mdiPackageVariant" size="72"></v-icon>
                <span class="mt-4">{{ t('toastEmpty') }}</span>
            </div>
            <div
                v-else-if="filelist.search_truncated"
                class="d-flex flex-column justify-center align-center px-4 py-4 text-disabled text-center"
                style="border-top:thin solid rgba(var(--v-border-color),var(--v-border-opacity))"
            >
                <em>{{ t('searchTruncated', [t({
                    max_results: 'searchTruncatedMaxResults',
                    max_entries: 'searchTruncatedMaxEntries',
                    timeout: 'searchTruncatedTimeout',
                }[filelist.search_truncated_reason])]) }}</em>
            </div>
        </v-skeleton-loader>
    </v-card>

    <v-card v-if="readmeItem" class="my-4" :style="glassmorphism.readme">
        <v-card-title class="d-flex align-center text-body-large">
            <v-icon icon="$mdiBookOpenVariant" size="small" class="mr-2"></v-icon>
            <span class="flex-grow-1">{{ readmeItem.filename }}</span>
            <v-btn
                variant="text"
                density="comfortable"
                :icon="readmeExpand ? '$mdiChevronUp' : '$mdiChevronDown'"
                @click="readmeExpand = !readmeExpand"
            ></v-btn>
        </v-card-title>
        <v-expand-transition>
            <div v-show="readmeExpand">
                <v-skeleton-loader
                    :loading="readmeSkeleton"
                    type="article"
                    style="background-color:transparent"
                >
                    <v-divider></v-divider>
                    <v-card-text v-if="readmeRichMode" v-html="readmeContent" class="markdown-body w-100 py-0"></v-card-text>
                    <v-card-text v-else>
                        <pre class="my-0" style="white-space:pre-wrap;word-break:keep-all"><code v-html="readmeContent"></code></pre>
                    </v-card-text>
                </v-skeleton-loader>
            </div>
        </v-expand-transition>
    </v-card>

    <v-pagination
        v-if="filelistPageCount > 1"
        class="my-4"
        active-color="primary"
        prev-icon="$mdiChevronLeft"
        next-icon="$mdiChevronRight"
        variant="elevated"
        :density="display.xs.value ? 'compact' : 'comfortable'"
        :total-visible="display.xs.value ? 5 : (display.smAndDown.value ? 7 : 9)"
        v-model="filelistPage"
        :length="filelistPageCount"
        @dblclick="filelistDoubleClick"
        style="position:sticky;bottom:32px"
    ></v-pagination>

    <v-dialog
        v-model="previewDialog"
        width="min(960px, calc(100vw - 32px))"
    >
        <v-card :style="glassmorphism.preview">
            <v-card-title class="d-flex align-center">
                <v-icon
                    :color="getColorFromExt(previewItem.ext)"
                    :icon="getIconFromExt(previewItem.ext)"
                    class="mr-2 flex-shrink-0"
                ></v-icon>
                <span class="flex-grow-1 text-truncate" :title="previewItem.name">
                    {{ previewItem.filename }}
                    <span class="d-none d-sm-inline">({{ formatSize(previewItem.size) }})</span>
                </span>
                <v-btn
                    v-if="externalViewer && (
                        ((previewMode === 'office' || previewMode === 'drawio') && !isLocal && previewExternalEditSrc) ||
                        (previewMode === 'photopea' && previewExternalEditSrc) ||
                        previewMode === 'image'
                    )"
                    variant="plain"
                    icon="$mdiSquareEditOutline"
                    density="comfortable"
                    @click="
                        previewMode === 'image'
                            ? (getLinkWithToken(previewItem).then(link => open(`https://www.photopea.com/#${encodeURIComponent(JSON.stringify({ files: [link] }))}`)))
                            : open(previewExternalEditSrc)
                    "
                ></v-btn>
                <v-btn
                    v-if="previewMode === 'image' || previewMode === 'video'"
                    variant="plain"
                    icon="$mdiChevronLeft"
                    density="comfortable"
                    @click="navigateMedia(-1)"
                ></v-btn>
                <v-btn
                    v-if="previewMode === 'image' || previewMode === 'video'"
                    variant="plain"
                    icon="$mdiChevronRight"
                    density="comfortable"
                    @click="navigateMedia(1)"
                ></v-btn>
                <v-btn
                    variant="plain"
                    icon="$mdiDownload"
                    density="comfortable"
                    :href="previewItem.fullpath"
                    :download="previewItem.filename"
                ></v-btn>
                <v-btn
                    variant="plain"
                    icon="$mdiClose"
                    density="comfortable"
                    @click="previewDialog = false"
                ></v-btn>
            </v-card-title>
            <v-divider></v-divider>
            <v-card-text
                v-if="previewMode === 'image'"
                class="py-4"
                style="max-height:calc(100vh - 48px - 52px - 16px)"
            >
                <img
                    :src="previewItem.fullpath"
                    :alt="previewItem.filename"
                    class="d-block mx-auto rounded"
                    style="max-width:100%;max-height:calc(100vh - 48px - 52px - 48px)"
                >
            </v-card-text>
            <v-card-text
                v-else-if="previewMode === 'video'"
                class="py-4"
                style="max-height:calc(100vh - 48px - 52px - 16px)"
            >
                <video
                    ref="previewVideo"
                    :src="previewItem.fullpath"
                    controls
                    autoplay
                    preload="metadata"
                    class="d-block mx-auto rounded"
                    style="max-width:100%"
                    :style="{ maxHeight: `calc(100vh - 48px - 52px - 48px${configureVideoPlaybackRate ? ' - 56px' : ''})` }"
                    @ratechange="previewVideoPlaybackRate = previewVideo.playbackRate"
                >
                    <track
                        v-for="e, i in previewVideoSubtitles"
                        kind="subtitles"
                        :label="e.label ?? `#${i} (${e.format})`"
                        :srclang="e.label"
                        :src="e.fullpath"
                        :default="i === 0"
                    >
                </video>
                <v-slider
                    v-if="configureVideoPlaybackRate"
                    color="primary"
                    thumb-label
                    :step=".1"
                    :min=".1"
                    :max="2"
                    :model-value="previewVideoPlaybackRate"
                    @update:modelValue="e => previewVideo.playbackRate = e"
                    :ticks="Object.fromEntries((display.xs.value ? [.5, 1, 2] : [.2, .5, 1, 1.5, 2]).map(e => [e, `${e}×`]))"
                    show-ticks="always"
                    class="mt-4"
                    hide-details
                >
                    <template v-slot:thumb-label="{ modelValue }">
                        <span class="text-white">{{ modelValue }}×</span>
                    </template>
                    <template v-slot:prepend>{{ t('videoPreviewPlaybackRate') }}</template>
                    <template v-slot:append>
                        <v-text-field
                            :model-value="previewVideoPlaybackRate"
                            @update:modelValue="e => previewVideo.playbackRate = e"
                            density="compact"
                            color="primary"
                            type="number"
                            variant="outlined"
                            hide-details
                            :min=".1"
                            :max="4"
                            suffix="×"
                            width="5em"
                        ></v-text-field>
                    </template>
                </v-slider>
            </v-card-text>
            <v-card-text
                v-else-if="previewMode === 'audio'"
                class="py-4 d-flex flex-column align-center"
                style="max-height:calc(100vh - 48px - 52px - 16px)"
            >
                <v-img
                    width="320"
                    height="320"
                    class="rounded flex-shrink-1"
                    aspect-ratio="1"
                    :src="previewAudioCover"
                >
                    <template v-slot:placeholder>
                        <div class="d-flex justify-center align-center rounded bg-primary-darken-1 mx-auto" style="height:320px;max-height:100%;aspect-ratio:1/1">
                            <v-icon icon="$mdiMusic" size="108" color="white"></v-icon>
                        </div>
                    </template>
                </v-img>
                <div class="my-4 text-center">
                    <div class="text-headline-medium">{{ previewAudioTitle || removeSuffix(previewItem.name, `.${previewItem.ext}`) }}</div>
                    <div
                        v-if="previewAudioArtist"
                        class="text-body-large text-truncate"
                        style="max-width:calc(min(960px, calc(100vw - 32px)) - 48px)"
                        :title="previewAudioArtist"
                    >{{ previewAudioArtist }}</div>
                    <div
                        v-if="previewAudioAlbum"
                        class="text-body-large text-truncate"
                        style="max-width:calc(min(960px, calc(100vw - 32px)) - 48px)"
                        :title="previewAudioAlbum"
                    >{{ previewAudioAlbum }}</div>
                </div>
                <v-slider
                    class="flex-grow-1 mb-4 w-100"
                    color="primary"
                    hide-details
                    min="0"
                    :max="previewAudioDuration"
                    :model-value="previewAudioCurrent"
                    @update:modelValue="e => previewAudioCurrent = previewAudio.currentTime = e"
                >
                    <template v-slot:prepend>{{ formatAudioTime(previewAudio.currentTime) }}</template>
                    <template v-slot:append>{{ formatAudioTime(previewAudioDuration) }}</template>
                </v-slider>
                <div class="d-flex align-center">
                    <v-btn
                        :icon="previewAudioShuffle ? '$mdiShuffle' : '$mdiShuffleDisabled'"
                        variant="plain"
                        class="mx-1"
                        @click="previewAudioShuffle = !previewAudioShuffle"
                    ></v-btn>
                    <v-btn
                        icon="$mdiSkipPrevious"
                        variant="plain"
                        class="mx-1"
                        @click="updateAudioTags((previewItem = previewAudioPrev(previewItem)))"
                    ></v-btn>
                    <v-btn
                        :icon="previewAudioPaused ? '$mdiPlay' : '$mdiPause'"
                        color="primary"
                        elevation="0"
                        class="mx-1"
                        @click="previewAudioPaused ? previewAudio.play() : previewAudio.pause(); previewAudioPaused = !previewAudioPaused"
                    ></v-btn>
                    <v-btn
                        icon="$mdiSkipNext"
                        variant="plain"
                        class="mx-1"
                        @click="updateAudioTags((previewItem = previewAudioNext(previewItem)))"
                    ></v-btn>
                    <v-btn
                        :icon="{
                            once: '$mdiRepeatOnce',
                            on: '$mdiRepeat',
                            off: '$mdiRepeatOff',
                        }[previewAudioRepeat]"
                        variant="plain"
                        class="mx-1"
                        @click="previewAudioRepeat = {
                            once: 'on',
                            on: 'off',
                            off: 'once',
                        }[previewAudioRepeat]"
                    ></v-btn>
                </div>
            </v-card-text>
            <v-card-text
                v-else-if="previewMode === 'pdf'"
                class="py-4"
                style="max-height:calc(100vh - 48px - 52px - 16px)"
            >
                <embed
                    :src="previewItem.fullpath"
                    type="application/pdf"
                    class="rounded"
                    style="width:100%;height:calc(100vh - 48px - 52px - 48px)"
                >
            </v-card-text>
            <v-card-text
                v-else-if="previewMode === 'office' || previewMode === 'drawio' || previewMode === 'photopea'"
                class="py-4"
                style="max-height:calc(100vh - 48px - 52px - 16px)"
            >
                <iframe
                    :src="previewExternalViewSrc"
                    class="rounded"
                    style="width:100%;height:calc(100vh - 48px - 52px - 48px)"
                    frameborder="0"
                    allow="local-network-access"
                ></iframe>
            </v-card-text>
            <v-card-text
                v-else-if="previewMode === 'font'"
                class="py-4"
                style="max-height:calc(100vh - 48px - 52px - 16px)"
            >
                <div
                    class="text-center mb-4"
                    :style="{
                        fontFamily: `${previewFontFamily},Adobe NotDef`,
                        fontSize: `${previewFontSize}px`,
                        fontWeight: previewFontWeight,
                        fontStyle: previewFontItalic ? 'italic' : undefined,
                    }"
                >
                    The quick brown fox jumps over the lazy dog.
                    <br>
                    0123456789.:,;'"(!?)+-*/=
                    <br>
                    {{ t('fontPreviewText') }}
                    <br>
                    <template v-if="previewFontText">{{ previewFontText }}</template>
                    <span v-else class="text-disabled">{{ t('fontPreviewTextPlaceholder') }}</span>
                </div>
                <v-divider></v-divider>
                <v-text-field
                    v-model="previewFontText"
                    :placeholder="t('fontPreviewTextPlaceholder')"
                    variant="underlined"
                    color="primary"
                >
                    <template v-slot:append-inner>
                        <v-btn
                            icon="$mdiFormatItalic"
                            variant="text"
                            :color="previewFontItalic ? 'primary' : undefined"
                            density="compact"
                            @click="previewFontItalic = !previewFontItalic"
                        ></v-btn>
                    </template>
                </v-text-field>
                <v-slider
                    v-model="previewFontSize"
                    color="primary"
                    thumb-label
                    :step="1"
                    :min="0"
                    :max="72"
                >
                    <template v-slot:thumb-label="{ modelValue }">
                        <span class="text-white">{{ modelValue }}</span>
                    </template>
                    <template v-slot:prepend>{{ t('fontPreviewSize') }}</template>
                    <template v-slot:append>
                        <v-text-field
                            v-model="previewFontSize"
                            density="compact"
                            color="primary"
                            type="number"
                            variant="outlined"
                            hide-details
                            :min="0"
                            :max="72"
                            width="5em"
                        ></v-text-field>
                    </template>
                </v-slider>
                <v-slider
                    v-model="previewFontWeight"
                    color="primary"
                    thumb-label
                    show-ticks="always"
                    :tick-size="4"
                    :step="100"
                    :min="100"
                    :max="900"
                    hide-details
                >
                    <template v-slot:thumb-label="{ modelValue }">
                        <span class="text-white">{{ modelValue }}</span>
                    </template>
                    <template v-slot:prepend>{{ t('fontPreviewWeight') }}</template>
                    <template v-slot:append>
                        <v-select
                            v-if="display.smAndUp.value"
                            v-model="previewFontWeight"
                            :items="[
                                { title: '100 (Thin)', value: 100 },
                                { title: '200 (Extra Light)', value: 200 },
                                { title: '300 (Light)', value: 300 },
                                { title: '400 (Regular)', value: 400 },
                                { title: '500 (Medium)', value: 500 },
                                { title: '600 (Semi Bold)', value: 600 },
                                { title: '700 (Bold)', value: 700 },
                                { title: '800 (Extra Bold)', value: 800 },
                                { title: '900 (Black)', value: 900 },
                            ]"
                            menu-icon="$mdiChevronDown"
                            color="primary"
                            variant="outlined"
                            density="compact"
                            hide-details
                            width="12em"
                        ></v-select>
                    </template>
                </v-slider>
            </v-card-text>
            <v-skeleton-loader
                v-else-if="previewMode === 'text'"
                :loading="previewSkeleton"
                type="paragraph, subtitle, sentences"
                class="overflow-y-auto"
                style="max-height:calc(100vh - 48px - 52px - 16px);background-color:transparent"
            >
                <v-card-text
                    v-if="previewItem.ext === 'md' || codeLanguageTable[previewItem.ext]"
                    v-html="previewContent"
                    class="pt-0 markdown-body"
                    :class="{
                        'pb-0': previewItem.ext !== 'md',
                        'w-100': previewItem.ext === 'md',
                    }"
                ></v-card-text>
                <v-card-text v-else class="py-0 markdown-body">
                    <pre style="white-space:pre-wrap;word-break:keep-all"><code>{{ previewContent }}</code></pre>
                </v-card-text>
            </v-skeleton-loader>
        </v-card>
    </v-dialog>

    <v-dialog
        v-model="editDialog"
        width="min(960px, calc(100vw - 32px))"
        :style="glassmorphism.preview"
    >
        <v-card>
            <v-card-title class="d-flex align-center">
                <v-icon
                    :color="getColorFromExt(editItem.ext)"
                    :icon="getIconFromExt(editItem.ext)"
                    class="mr-2 flex-shrink-0"
                ></v-icon>
                <span class="flex-grow-1 text-truncate" :title="editItem.name">
                    {{ editItem.filename }}
                </span>
                <v-btn
                    variant="plain"
                    :icon="editWrap ? '$mdiFormatTextWrappingWrap' : '$mdiFormatTextWrappingOverflow'"
                    density="comfortable"
                    @click="editWrap = !editWrap"
                ></v-btn>
                <v-btn
                    variant="plain"
                    icon="$mdiContentSave"
                    density="comfortable"
                    @click="saveEditContent"
                ></v-btn>
                <v-btn
                    variant="plain"
                    icon="$mdiClose"
                    density="comfortable"
                    @click="editDialog = false"
                ></v-btn>
            </v-card-title>
            <v-divider></v-divider>
            <v-skeleton-loader
                :loading="editSkeleton"
                type="paragraph, subtitle, sentences"
                class="overflow-y-auto"
                style="max-height:calc(100vh - 48px - 52px - 16px)"
            >
                <v-card-text>
                    <textarea
                        v-model="editContent"
                        :wrap="editWrap ? 'soft' : 'off'"
                        style="font-family:ui-monospace,'Cascadia Mono','JetBrains Mono','Segoe UI Mono','Liberation Mono',Menlo,Monaco,Consolas,sans-serif;width:100%;height:calc(100vh - 48px - 52px - 16px - 34px);resize:none;border:none;outline:none;font-size:1rem"
                    ></textarea>
                </v-card-text>
            </v-skeleton-loader>
        </v-card>
    </v-dialog>

    <v-dialog
        v-model="aria2Dialog"
        width="min(540px, calc(100vw - 32px))"
        :style="glassmorphism.preview"
    >
        <v-card>
            <v-card-title class="d-flex align-center">
                <v-icon
                    color="primary"
                    icon="$mdiDownloadNetworkOutline"
                    class="mr-2 flex-shrink-0"
                ></v-icon>
                <span class="flex-grow-1 text-truncate" :title="t('dialogAria2', [aria2Item.filename  + (aria2Item.is_dir ? '.zip' : '')])">
                    {{ t('dialogAria2', [aria2Item.filename  + (aria2Item.is_dir ? '.zip' : '')]) }}
                </span>
                <v-btn
                    variant="plain"
                    icon="$mdiClose"
                    density="comfortable"
                    @click="aria2Dialog = false"
                ></v-btn>
            </v-card-title>
            <v-divider></v-divider>
            <v-card-text>
                <v-text-field
                    class="mb-4"
                    v-model="aria2Config.endpoint"
                    hide-details
                    clearable
                    color="primary"
                    :label="t('aria2Endpoint')"
                    placeholder="http://example.com:6800/jsonrpc"
                    :rules="[() => urlCanParse(aria2Config.endpoint)]"
                ></v-text-field>
                <v-text-field
                    class="mb-4"
                    v-model="aria2Config.token"
                    hide-details
                    color="primary"
                    :label="t('aria2Token')"
                    :type="aria2TokenVisible ? 'text' : 'password'"
                    :append-inner-icon="aria2TokenVisible ? '$mdiEyeOff' : '$mdiEye'"
                    @click:append-inner="aria2TokenVisible = !aria2TokenVisible"
                ></v-text-field>
                <v-text-field
                    class="mb-4"
                    v-model="aria2Config.dir"
                    hide-details
                    clearable
                    color="primary"
                    :label="t('aria2Dir')"
                ></v-text-field>
                <v-text-field
                    class="mb-4"
                    v-model="aria2Filename"
                    hide-details
                    clearable
                    color="primary"
                    :label="t('aria2Filename')"
                ></v-text-field>
                <details class="mb-4 text-body-small text-grey">
                    <summary>{{ t('aria2HelpSummary') }}</summary>
                    <p>{{ t('aria2Help0Prefix') }}<a style="color:rgb(var(--v-theme-primary))" href="https://aria2.github.io/" target="_blank" rel="noopener noreferrer">aria2</a>{{ t('aria2Help0Suffix') }}</p>
                    <p>{{ t('aria2Help1Prefix') }}<code><a style="color:rgb(var(--v-theme-primary))" href="https://aria2.github.io/manual/en/html/aria2c.html#cmdoption-rpc-allow-origin-all" target="_blank" rel="noopener noreferrer">rpc-allow-origin-all</a></code>{{ t('aria2Help1Suffix') }}</p>
                </details>
                <v-row>
                    <v-col cols="6">
                        <v-btn
                            block
                            @click="checkAria2Version"
                            :disabled="!urlCanParse(aria2Config.endpoint)"
                        >{{ t('dialogAria2Check') }}</v-btn>
                    </v-col>
                    <v-col cols="6">
                        <v-btn
                            block
                            color="primary"
                            @click="triggerAria2Download"
                            :disabled="!urlCanParse(aria2Config.endpoint)"
                        >{{ t('dialogAria2Download') }}</v-btn>
                    </v-col>
                </v-row>
            </v-card-text>
        </v-card>
    </v-dialog>

    <audio
        ref="previewAudio"
        preload="metadata"
        class="d-none"
        :src="filelistPathsAudio.map(e => e.fullpath).includes(previewItem.fullpath) ? previewItem.fullpath : undefined"
        :autoplay="!previewAudioPaused"
        :loop="previewAudioRepeat === 'on'"
        @error="$toast.error(t('toastFailedLoadAudio'))"
        @play="previewAudioPaused = false"
        @pause="previewAudioPaused = true"
        @ended="previewAudioEnded"
        @loadedmetadata="previewAudioDuration = previewAudio.duration"
        @timeupdate="previewAudioCurrent = previewAudio.currentTime"
    ></audio>
</template>

<script setup>
import { ref, computed, onMounted, watch, nextTick, getCurrentInstance, mergeProps, reactive, shallowRef } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useDisplay } from 'vuetify';
import isLocalAddress from 'is-local-address';
import { marked } from 'marked';
import prism from 'prismjs';
import { useI18n } from 'petite-vue-i18n';
import QuickLRU from 'quick-lru';
import subsrt from 'subsrt';
import * as jsmediatags from '../mami-chan/index.js';
import Uploader from '../uploader.js';
import NotDefFont from '../assets/AND-Regular.woff2?inline';
import {
    getExt,
    getIconFromExt,
    getColorFromExt,
    formatSize,
    formatTimestamp,
    pathPrefix,
    removePrefix,
    removeSuffix,
    debounce,
    codeLanguageTable,
    previewableImageExts,
    previewableVideoExts,
    previewableAudioExts,
    previewableTextExts,
    previewableFontExts,
    previewableOfficeExts,
    previewableDrawioExts,
    previewablePhotopeaExts,
    previewableTextFilenames,
    readmeFilenames,
} from '../common.js';

const { $dialog, $toast } = getCurrentInstance().appContext.config.globalProperties;
const { t } = useI18n();

/**
 * @param {RequestInfo | URL} input
 * @param {RequestInit | undefined} init
 * @returns {Promise<Response>}
 */
const dufsfetch = async (input, init = {}) => {
    try {
        const r = await fetch(input, init);
        if (r.status >= 400) {
            const body = await r.text();
            const e = new Error((r.headers.has('X-Dufs-Error-Code') && body) ? body : r.statusText);
            e.status = r.status;
            throw e;
        }
        return r;
    } catch (e) {
        $toast.error(e.toString());
        throw e;
    }
};

/**
 * @typedef {{
 *      path_type: "Dir" | "SymlinkDir" | "File" | "SymlinkFile",
 *      name: String,
 *      mtime: Number,
 *      size: Number,
 *      etag: String | null,
 *      allow_upload: Boolean,
 *      allow_delete: Boolean,
 *      readonly_descendant: Boolean,
 *      is_dir: Boolean,
 *      is_symlink: Boolean,
 *      ext: String,
 *      fullpath: String,
 *      filename: String,
 * }} PathItem
 * @typedef {{
 *      allow_archive: Boolean,
 *      allow_delete: Boolean,
 *      allow_search: Boolean,
 *      allow_upload: Boolean,
 *      auth: Boolean,
 *      dir_exists: Boolean,
 *      href: String,
 *      kind: "Index" | "Edit",
 *      paths: PathItem[],
 *      search_truncated: Boolean | undefined,
 *      search_truncated_reason: 'max_results' | 'max_entries' | 'timeout' | undefined,
 *      uri_prefix: String,
 *      user: String | null,
 * }} DufsData
 */

const route = useRoute();
const router = useRouter();
const display = useDisplay();

const isLocal = isLocalAddress(location.hostname);
const externalViewer = window.__DUFS_MATERIAL_CONFIG__?.externalViewer;
const preferPreview = window.__DUFS_MATERIAL_CONFIG__?.preferPreview;
const configureVideoPlaybackRate = window.__DUFS_MATERIAL_CONFIG__?.configureVideoPlaybackRate;
const codeHighlightMaxLines = window.__DUFS_MATERIAL_CONFIG__?.codeHighlightMaxLines;
const codeHighlightMaxLineLength = window.__DUFS_MATERIAL_CONFIG__?.codeHighlightMaxLineLength;
const open = url => window.open(url);
const urlCanParse = URL.canParse;

/** @type {QuickLRU<string, DufsData>} */
const lru = new QuickLRU({
    maxSize: window.__DUFS_MATERIAL_CONFIG__?.cache?.size ?? 128,
    maxAge: window.__DUFS_MATERIAL_CONFIG__?.cache?.age ?? 1800000,
});

const glassmorphism = Object.fromEntries(['filelist', 'readme', 'preview'].map(k => {
    const e = window.__DUFS_MATERIAL_CONFIG__?.glassmorphism?.[k];
    return [k, e ? {
        backdropFilter: `blur(${e.blur}px)`,
        backgroundColor: `color-mix(in srgb, rgb(var(--v-theme-surface)) ${e.alpha * 100}%, transparent) !important`,
    } : {}];
}));

const filelistSkeleton = ref(false);
const readmeSkeleton = ref(false);
const previewSkeleton = ref(false);
const editSkeleton = ref(false);
const search = ref('');
const sortColumn = ref('');
const sortOrderDesc = ref(false);

/** @type {import('vue').Ref<DufsData>} */
const filelist = shallowRef({
    paths: [],
});

const filelistPathsSorted = computed(() => {
    switch (sortColumn.value) {
        case 'name':
            // sorting - Natural sort of alphanumerical strings in JavaScript - Stack Overflow
            // https://stackoverflow.com/questions/2802341#answer-38641281
            const c = new Intl.Collator(undefined, {numeric: true, sensitivity: 'base'});
            return [...filelist.value.paths].sort((a, b) => c.compare(a[sortColumn.value], b[sortColumn.value]) * (sortOrderDesc.value ? -1 : 1));
        case 'mtime':
        case 'size':
            return [...filelist.value.paths].sort((a, b) => (a[sortColumn.value] - b[sortColumn.value]) * (sortOrderDesc.value ? -1 : 1));
        default:
            return filelist.value.paths;
    }
});
const filelistPageSize = window.__DUFS_MATERIAL_CONFIG__?.limit || Infinity;
const filelistPageCount = computed(() => Math.ceil(filelistPathsSorted.value.length / filelistPageSize));
const filelistPage = ref(1);
/**
 * @param {MouseEvent} e
 */
const filelistDoubleClick = async e => {
    const page = parseInt(await $dialog.promises.prompt(t('dialogPageSkipLabel', [1, filelistPageCount.value]), t('titlePageSkip'), { persistent: true }));
    if (!isNaN(page) && 1 <= page && page <= filelistPageCount.value) filelistPage.value = page;
};

const readmeItem = computed(() => filelist.value.paths.find(e => !e.is_dir && readmeFilenames.has(e.filename.toLowerCase())));

/**
 * Start and end with /
 * @type {import('vue').Ref<String>}
 */
const currentPath = computed(() => route.params.path ? route.params.path.map(e => `/${encodeURIComponent(e)}`).join('') : '/');
/**
 * Start and end with /
 * @type {import('vue').Ref<String>}
 */
const currentPathWithoutPrefix = computed(() => '/' + removePrefix(currentPath.value, pathPrefix));

/**
 * @param {PathItem} e
 */
const additionalPathItem = e => {
    e.is_dir = e.path_type === 'Dir' || e.path_type === 'SymlinkDir';
    e.is_symlink = e.path_type === 'SymlinkDir' || e.path_type === 'SymlinkFile';
    e.ext = getExt(e.name).toLowerCase();
    e.fullpath = currentPath.value + encodeURIComponent(e.name).replaceAll('%2F', '/');
    e.filename = e.name.split('/').pop();
};

/**
 * @param {Boolean} force
 */
const updateFilelist = async (force = false) => {
    // 不允许路径不以/结尾
    if (!route.path.endsWith('/')) {
        return await router.replace(route.path + '/');
    }
    // 也不允许路径以多个/结尾
    if (route.path.match(/\/{2,}$/)) {
        return await router.replace(route.path.replace(/\/{2,}$/, '/'));
    }
    document.title = (window.__DUFS_MATERIAL_CONFIG__?.document || 'Index of ${path} - dufs').replaceAll('${path}', decodeURIComponent(removeSuffix(currentPathWithoutPrefix.value, '/')) || '/');
    let items;
    if (window.__INITIAL_DATA__) {
        items = window.__INITIAL_DATA__;
        items.paths.forEach(additionalPathItem);
        lru.set(`${currentPath.value}?${new URLSearchParams([['json', '']])}`, items);
        delete window.__INITIAL_DATA__;
    } else {
        const sp = new URLSearchParams([
            ['json', ''],
        ])
        if (search.value) {
            sp.append('q', search.value);
        }
        const src = `${currentPath.value}?${sp}`;
        if (!force && !search.value && lru.has(src)) {
            if (!__IS_PROD__) console.log(`Load filelist from cache: ${src}`);
            items = lru.get(src);
        } else {
            // Don't show skeleton if loading time is less than 150ms
            const st = setTimeout(() => filelistSkeleton.value = true, 150);
            if (!__IS_PROD__) console.time(`Load filelist: ${src}`);
            items = await dufsfetch(src).then(r => {
                // 使用 render-try-index 时，带有 index.html 的目录不会返回 JSON 而是直接返回 HTML 文件的内容
                if (!r.headers.get('Content-Type').startsWith('application/json')) {
                    location.href = currentPath.value;
                    return;
                }
                return r.json();
            });
            if (!items) return;
            if (!__IS_PROD__) console.timeEnd(`Load filelist: ${src}`);
            filelistSkeleton.value = false;
            clearTimeout(st);
            items.paths.forEach(additionalPathItem);
            if (!search.value) lru.set(src, items);
        }
    }
    filelist.value = items;
};
const updateFilelistResetPage = () => updateFilelist().then(() => filelistPage.value = 1);

const breadcrumb = computed(() => {
    const r = [];
    let h = pathPrefix;
    for (const p of removeSuffix(currentPathWithoutPrefix.value, '/').split('/').slice(1)) {
        h += p + '/';
        r.push({ title: decodeURIComponent(p), href: h });
    }
    return r;
});

const previewDialog = ref(false);
const previewMode = ref('');
/** @type {import('vue').Ref<PathItem>} */
const previewItem = ref({});
const previewContent = ref('');

const editDialog = ref(false);
const editWrap = ref(true);
/** @type {import('vue').Ref<PathItem>} */
const editItem = ref({});
const editContent = ref('');

const readmeExpand = ref(true);
const readmeRichMode = ref(false);
const readmeContent = ref('');

const aria2Dialog = ref(false);
/** @type {import('vue').Ref<PathItem>} */
const aria2Item = ref({});
const aria2Filename = ref('');
const aria2TokenVisible = ref(false);
const aria2Config = reactive(localStorage.aria2Config ? JSON.parse(localStorage.aria2Config) : {
    endpoint: 'http://localhost:6800/jsonrpc',
    token: '',
    dir: '',
});
watch(aria2Config, () => {
    if (URL.canParse(aria2Config.endpoint)) {
        localStorage.setItem('aria2Config', JSON.stringify(aria2Config));
    }
});

watch(previewDialog, () => {
    if (!previewDialog.value) setTimeout(() => previewItem.value = {}, 250);
});

(() => {
    const image = new Image;
    image.onload = () => {};
    image.onerror = () => {
        if (!window.__DUFS_MATERIAL_CONFIG__?.jxlPolyfill) {
            previewableImageExts.delete('jxl');
            previewablePhotopeaExts.add('jxl');
            return;
        }
        const unwatchHandle = watch(previewItem, () => {
            if (previewMode.value === 'image' && previewItem.value.ext === 'jxl') {
                import(
                    /* @vite-ignore */
                    typeof window.__DUFS_MATERIAL_CONFIG__?.jxlPolyfill === 'string'
                        ? window.__DUFS_MATERIAL_CONFIG__?.jxlPolyfill
                        : 'https://cdn.jsdelivr.net/npm/jxl-rs-polyfill/dist/jxl-polyfill.min.js'
                ).then(({ JXLPolyfill }) => {
                    (new JXLPolyfill).start();
                    unwatchHandle();
                });
            }
        });
    };
    image.src = 'data:image/jxl;base64,/wp/QCQIBgEAFABLEiRhAA';
})();

const updateReadme = async () => {
    if (!readmeItem.value) return;
    const st = setTimeout(() => readmeSkeleton.value = true, 150);
    const r = await dufsfetch(`${readmeItem.value.fullpath}`).then(r => r.text());
    readmeSkeleton.value = false;
    clearTimeout(st);
    if (readmeItem.value.ext === 'md') {
        readmeContent.value = marked.parse(r);
        readmeRichMode.value = true;
    } else {
        readmeContent.value = r
            // Can I escape HTML special chars in JavaScript? - Stack Overflow
            // https://stackoverflow.com/questions/6234773#follow-up-138256465
            .replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)
            // javascript - What is the easiest way to replace a url string (in a text) with an anchor tag? - Stack Overflow
            // https://stackoverflow.com/questions/7331192#answer-7331361
            .replace(
                /(\b(https?|ftp|file):\/\/[\-A-Z0-9+&@#\/%?=~_|!:,.;]*[\-A-Z0-9+&@#\/%=~_|])/img,
                '<a href="$1" style="color:rgb(var(--v-theme-primary))">$1</a>',
            );
        readmeRichMode.value = false;
    }
};

const updatePreviewContent = async () => {
    if (!previewItem.value.fullpath) return;
    const st = setTimeout(() => previewSkeleton.value = true, 150);
    const r = await dufsfetch(previewItem.value.fullpath).then(r => r.text());;
    previewSkeleton.value = false;
    clearTimeout(st);
    if (previewItem.value.ext === 'md') {
        previewContent.value = marked.parse(r);
    } else {
        const lineLengths = r.split('\n').map(e => e.trim().length);
        const skipHighlight = (
            (codeHighlightMaxLines && lineLengths.length > codeHighlightMaxLines) ||
            (codeHighlightMaxLineLength && Math.max.apply(null, lineLengths) > codeHighlightMaxLineLength)
        );
        const lang = skipHighlight ? 'plain' : codeLanguageTable[previewItem.value.ext];
        if (lang && prism.languages[lang]) {
            previewContent.value = `<pre class="line-numbers language-${lang} w-100" style="background:none"><code class="language-${lang}">${prism.highlight(r, prism.languages[lang], lang)}</code></pre>`;
            nextTick(() => prism.highlightAll());
        } else {
            previewContent.value = r;
        }
    }
};

const updateEditContent = async () => {
    if (!editItem.value.fullpath) return;
    const st = setTimeout(() => editSkeleton.value = true, 150);
    const r = await dufsfetch(editItem.value.fullpath).then(r => r.text());
    editSkeleton.value = false;
    clearTimeout(st);
    editContent.value = r;
};

// FIXME: Vite的proxy server似乎不能处理非标准HTTP method（直接返回400，甚至没有响应头）
// 但是这两个应该没有问题

// FIXME: 在Firefox上，弹出登录对话框后点击取消或什么都不填就确认多次，之后不会再弹出登录对话框，除非重启浏览器或Ctrl+F5
const login = async () => {
    await dufsfetch(`${currentPath.value}?${new URLSearchParams([['login', '']])}`, { method: 'CHECKAUTH' });
    lru.clear();
    await updateFilelist();
};

const logout = async () => {
    if (!(await $dialog.promises.confirm(t('dialogLogout', [filelist.value.user]), t('actionLogout')))) return;
    await new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest;
        xhr.onload = resolve;
        xhr.onerror = reject;
        xhr.open('LOGOUT', `${currentPath.value}`, true, filelist.value.user);
        xhr.send();
    });
    lru.clear();
    await updateFilelist();
};

const saveEditContent = async () => {
    if (!editItem.value.fullpath) return;
    editDialog.value = false;
    await dufsfetch(
        editItem.value.fullpath,
        {
            method: 'PUT',
            body: editContent.value,
        },
    ).then(r => r.text());
    $toast.success(t('toastSaveEdit', [editItem.value.name]));
    await updateFilelist(true);
};

onMounted(updateFilelist);
onMounted(updateReadme);

watch(currentPath, updateFilelistResetPage);
watch(search, debounce(updateFilelistResetPage, 250));
watch(readmeItem, updateReadme);

/**
 * @param {PathItem} e
 */
const deleteFile = async e => {
    if (!(await $dialog.promises.confirm(t('dialogDeleteConfirm', [e.name]), t(e.is_dir ? 'actionDeleteFolder' : 'actionDeleteFile')))) return;
    await dufsfetch(e.fullpath, { method: 'DELETE' });
    await updateFilelist(true);
};

/**
 * @param {PathItem} e
 */
const moveFile = async e => {
    const path = await $dialog.promises.prompt(t('dialogMoveLabel'), t('actionMove'), {value: '/' + decodeURIComponent(removePrefix(e.fullpath, pathPrefix))});
    if (!path) return;
    const pathParts = removePrefix(path.startsWith('/') ? (pathPrefix + removePrefix(path, '/')) : (currentPath.value + path), '/').split('/');
    const pathResolvedParts = [];
    for (const part of pathParts) {
        if (part === '.') {
            continue;
        } else if (part === '..') {
            pathResolvedParts.pop();
        } else {
            pathResolvedParts.push(part);
        }
    }
    await dufsfetch(
        e.fullpath,
        {
            method: 'MOVE',
            headers: {
                'Destination': '/' + pathResolvedParts.map(encodeURIComponent).join('/'),
            },
        }
    );
    $toast.success(t(e.is_dir ? 'toastMoveFolder' : 'toastMoveFile'));
    await updateFilelist(true);
};

/**
 * @param {PathItem} e
 */
const getLinkWithToken = async e => {
    const token = filelist.value.user ? (await dufsfetch(`${e.fullpath}?${e.is_dir ? 'zip&' : ''}tokengen`).then(r => r.text())) : '';
    const link = new URL(`${location.protocol}//${location.host}${e.fullpath}`);
    if (e.is_dir) link.searchParams.set('zip', '');
    if (token) link.searchParams.set('token', token);
    return link.toString();
};

/**
 * @param {PathItem} e
 */
const copyLinkWithToken = async e => {
    const link = await getLinkWithToken(e);
    if (navigator.clipboard) {
        await navigator.clipboard.writeText(link);
    } else {
        const el = document.createElement('textarea');
        el.value = link;
        document.body.appendChild(el);
        el.select();
        document.execCommand('copy');
        document.body.removeChild(el);
    }
    $toast.success(t('toastCopyLinkWithToken', [formatTimestamp(parseInt((new URL(link)).searchParams.get('token').substring(128, 144), 16))]));
};

const checkAria2Version = async () => {
    try {
        const params = [];
        if (aria2Config.token) {
            params.unshift(`token:${aria2Config.token}`);
        }
        await fetch(aria2Config.endpoint, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                jsonrpc: '2.0',
                id: `dufs-material-assets-${Date.now()}`,
                method: 'aria2.getVersion',
                params,
            }),
        })
            .then(r => r.json())
            .then(r => {
                if (r.error) {
                    throw new Error(r.error.message);
                }
                $toast.success(t('toastAria2Check', [r.result.version]));
            });
    } catch (err) {
        $toast.error(t('toastAria2ErrorWithReason', [err.toString()]));
    }
};

const triggerAria2Download = async () => {
    try {
        const link = await getLinkWithToken(aria2Item.value);
        const params = [[link], {}];
        if (aria2Config.dir) {
            params[1].dir = aria2Config.dir;
        }
        if (aria2Filename.value) {
            params[1].out = aria2Filename.value;
        }
        if (aria2Config.token) {
            params.unshift(`token:${aria2Config.token}`);
        }
        await fetch(aria2Config.endpoint, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                jsonrpc: '2.0',
                id: `dufs-material-assets-${Date.now()}`,
                method: 'aria2.addUri',
                params,
            }),
        })
            .then(r => r.json())
            .then(r => {
                if (r.error) {
                    throw new Error(r.error.message);
                }
            });
        $toast.success(t('toastAria2Success'));
        aria2Dialog.value = false;
    } catch (err) {
        $toast.error(t('toastAria2ErrorWithReason', [err.toString()]));
    }
};

/**
 * @type {import('vue').Ref<Uploader[]>}
 */
const uploadlist = ref([]);
const uploadFilesSelectResolve = ref(() => {});
const uploadFilesClick = async () => {
    /** @type {File[]} */
    const files = Array.from(await new Promise(resolve => {
        document.getElementById('upload').value = null;
        document.getElementById('upload').click();
        uploadFilesSelectResolve.value = resolve;
    }));
    if (!files.length) return;
    files
        .map(file => {
            const cp = currentPath.value;
            return new Uploader(
                cp + encodeURIComponent(file.name).replaceAll('%2F', '/'),
                file,
                () => currentPath.value === cp && updateFilelist(true),
            );
        })
        .forEach(e => {
            const r = reactive(e);
            uploadlist.value.push(r);
            r.upload();
        });
};
document.body.addEventListener('dragenter', e => e.preventDefault());
document.body.addEventListener('dragover', e => e.preventDefault());
document.body.addEventListener('drop', async e => {
    e.preventDefault();
    if (!filelist.value.allow_upload) {
        return $toast.warning(t('toastUploadDisabled'));
    };
    /** @type {(items: (FileSystemDirectoryEntry | FileSystemFileEntry)[], arr: [String, File][]) => Promise<[String, File][]>} */
    const readEntries = async (entries, arr = []) => {
        for (const entry of entries) {
            if (entry.isDirectory) {
                /** @type {(FileSystemDirectoryEntry | FileSystemFileEntry)} */
                const reader = entry.createReader();
                let batch;
                do {
                    batch = await new Promise((resolve, reject) =>
                        reader.readEntries(resolve, reject)
                    );
                    await readEntries(batch, arr);
                } while (batch.length > 0);
            } else if (entry.isFile) {
                arr.push(await new Promise((resolve, reject) => entry.file(e => resolve([entry.fullPath.replace(/^\//, ''), e]), reject)));
            }
        }
        return arr;
    };
    const files = await readEntries(Array.from(e.dataTransfer.items).map(e => e.webkitGetAsEntry()));
    if (
        !files.length ||
        !(await $dialog.promises.confirm(
            `<p>${t('dialogUploadBody', [files.length], files.length)}</p><ul style="list-style-position:inside">${files.map(([path, file]) => `<li>${path} (${formatSize(file.size)})</li>`).join('')}</ul>`,
            t('titleUploadFile'),
            {
                rawHtml: true,
            }
        ))
    ) return;
    files
        .map(([path, file]) => {
            const cp = currentPath.value;
            return new Uploader(
                cp + encodeURIComponent(path).replaceAll('%2F', '/'),
                file,
                () => {
                    if (currentPath.value === cp) updateFilelist(true);
                    $toast.success(t('toastUploadSuccess', [file.name]));
                },
                err => $toast.error(t(err ? 'toastUploadErrorWithReason' : 'toastUploadError', [file.name, err?.message ?? err])),
            );
        })
        .forEach(e => {
            const r = reactive(e);
            uploadlist.value.push(r);
            r.upload();
        });
});
const uploadlistMenu = ref(false);
let uploadlistMenuTimer = null;
const uploadFilesDown = () => {
    uploadlistMenuTimer = setTimeout(() => {
        uploadlistMenu.value = true;
        uploadlistMenuTimer = null;
    }, 500);
};
const uploadFilesUp = () => {
    clearTimeout(uploadlistMenuTimer);
    if (uploadlistMenuTimer !== null) uploadFilesClick();
};
addEventListener('beforeunload', e => {
    if (uploadlist.value.some(t => !t.uploaded && !t.fail)) {
        e.preventDefault();
        e.returnValue = '';
    }
});

const createFolder = async () => {
    const path = await $dialog.promises.prompt(t('dialogCreateFolderLabel'), t('titleCreateFolder'));
    if (!path) return;
    const url = currentPath.value + encodeURIComponent(path).replaceAll('%2F', '/');
    if (await dufsfetch(url + '/?json').then(r => r.json()).then((/** @type {DufsData} */ r) => r.dir_exists)) {
        return $toast.warning(t('toastCreateFolderExists', [path]));
    }
    await dufsfetch(url, { method: 'MKCOL' });
    $toast.success(t('toastCreateFolder', [path]));
    await updateFilelist(true);
};

const createFile = async () => {
    const path = await $dialog.promises.prompt(t('dialogCreateFileLabel'), t('titleCreateFile'));
    if (!path) return;
    const url = currentPath.value + encodeURIComponent(path).replaceAll('%2F', '/');
    try {
        const status = await fetch(url, { method: 'HEAD' }).then(r => r.status);
        if (status === 200) {
            return $toast.warning(t('toastCreateFileExists', [path]));
        } else if (status !== 404) {
            const e = new Error(r.statusText);
            e.status = r.status;
            throw e;
        }
    } catch (err) {
        $toast.error(err.toString());
    }
    await dufsfetch(url, { method: 'PUT' });
    $toast.success(t('toastCreateFile', [path]));
    await updateFilelist(true);
};

const previewAudioPaused = ref(true);
const previewAudioShuffle = ref(false);
/** @type {import('vue').Ref<'once' | 'on' | 'off'>} */
const previewAudioRepeat = ref('once');
const previewAudioCurrent = ref(0);
const previewAudioDuration = ref(0);
const previewAudioCover = ref(null);
const previewAudioTitle = ref('');
const previewAudioArtist = ref('');
const previewAudioAlbum = ref('');
/** @type {import('vue').Ref<HTMLAudioElement>} */
const previewAudio = ref(null);
const formatAudioTime = t => {
    t = t || 0;
    return `${Math.floor(t / 60).toString().padStart(2, 0)}:${(Math.round(t) % 60).toString().padStart(2, 0)}`;
};
const filelistPathsAudio = computed(() => filelistPathsSorted.value.filter(e => previewableAudioExts.has(e.ext)));

const previewableMedia = computed(() => {
    if (!filelist.value.paths) return [];
    return filelist.value.paths.filter(p =>
        previewableImageExts.has(p.ext) || previewableVideoExts.has(p.ext)
    );
});

const previewAudioPrev = e => {
    const index = filelistPathsAudio.value.map(e => e.fullpath).indexOf(e.fullpath);
    return filelistPathsAudio.value[index === 0 ? (filelistPathsAudio.value.length - 1) : (index - 1)];
};
const previewAudioNext = e => {
    const index = filelistPathsAudio.value.map(e => e.fullpath).indexOf(e.fullpath);
    return filelistPathsAudio.value[index === filelistPathsAudio.value.length - 1 ? 0 : (index + 1)];
};
const previewAudioEnded = async () => {
    if (filelistPathsAudio.value.length === 1 || previewAudioRepeat.value === 'once') {
        previewAudioPaused.value = true;
        previewAudio.value.currentTime = 0;
    } else {
        let next;
        if (previewAudioShuffle.value) {
            const p = filelistPathsAudio.value.filter(e => e.fullpath !== previewItem.value.fullpath);
            next = p[Math.floor(Math.random() * p.length)];
        } else {
            next = previewAudioNext(previewItem.value);
        }
        updateAudioTags((previewItem.value = next));
        let r;
        await new Promise(resolve => previewAudio.value.addEventListener('loadedmetadata', (r = resolve)));
        previewAudio.value.removeEventListener('loadedmetadata', r);
        previewAudio.value.play();
    }
};
watch(previewDialog, () => {
    previewAudio.value.pause();
    if (navigator.mediaSession) {
        navigator.mediaSession.metadata = null;
    }
});

/** @type {import('vue').Ref<HTMLVideoElement>} */
const previewVideo = ref(null);
const previewVideoPlaybackRate = ref(1);
/** @type {import('vue').Ref<{ fullpath: string, label: string, format: string }[]>} */
const previewVideoSubtitles = ref([]);

/**
 * @param {PathItem} e
 */
const updateVideoSubtitles = async e => {
    const filenameWithoutExt = removeSuffix(e.filename, '.' + getExt(e.filename));
    const subtitleFiles = await Promise.all(
        filelist.value.paths
            .reduce((a, c) => {
                if (!c.is_dir) {
                    const m = removePrefix(c.filename, filenameWithoutExt).match(/^(?:\.(.+?))?\.(vtt|srt|ass)$/i);
                    if (m) {
                        a.push({
                            fullpath: c.fullpath,
                            label: m[1],
                            format: m[2].toLowerCase(),
                        });
                    }
                }
                return a;
            }, [])
            .map(async (/** @type {{ fullpath: string, label: string, format: string }} */ e) => ({
                fullpath: (e.format === 'vtt'
                    ? e.fullpath
                    : URL.createObjectURL(new Blob(
                        [subsrt.convert(
                            await dufsfetch(e.fullpath).then(r => r.text()),
                            { format: 'vtt' },
                        )],
                        { type: 'text/vtt' },
                    ))
                ),
                label: e.label,
                format: e.format,
            }))
    );
    previewVideoSubtitles.value.length = 0;
    previewVideoSubtitles.value.push(...subtitleFiles);
};
watch(previewDialog, () => {
    if (!previewDialog.value) {
        previewVideoSubtitles.value.forEach(e => e.fullpath.startsWith('blob:') && URL.revokeObjectURL(e.fullpath));
        previewVideoSubtitles.value.length = 0;
    }
});

if (navigator.mediaSession) {
    watch([previewAudioTitle, previewAudioArtist, previewAudioAlbum, previewAudioCover], () => {
        navigator.mediaSession.metadata = new MediaMetadata({
            title: previewAudioTitle.value,
            artist: previewAudioArtist.value,
            album: previewAudioAlbum.value,
            artwork: [{ src: previewAudioCover.value }],
        });
    });
    navigator.mediaSession.setActionHandler('previoustrack', () => updateAudioTags((previewItem.value = previewAudioPrev(previewItem.value))));
    navigator.mediaSession.setActionHandler('nexttrack', () => updateAudioTags((previewItem.value = previewAudioNext(previewItem.value))));
}

/**
 * @param {Number} step - 1 to Next, to Prev
 */
const navigateMedia = (step) => {
    const list = previewableMedia.value;
    if (list.length <= 1) return;

    const currentIndex = list.findIndex(item => item.fullpath === previewItem.value.fullpath);

    let newIndex = currentIndex + step;
    if (newIndex >= list.length) newIndex = 0;
    if (newIndex < 0) newIndex = list.length - 1;

    const newItem = list[newIndex];

    previewItem.value = newItem;

    if (previewableImageExts.has(newItem.ext)) {
        previewMode.value = 'image';
    } else if (previewableVideoExts.has(newItem.ext)) {
        previewMode.value = 'video';
        updateVideoSubtitles(newItem);
    }
};

/**
 * @param {PathItem} e
 */
const updateAudioTags = async e => {
    try {
        /**
         * @type {{
         *      title: String,
         *      artist: String,
         *      album: String,
         *      picture: {
         *          format: String,
         *          data: Number[],
         *      },
         * }}
         */
        const tags = await new Promise(
            (resolve, reject) => (new jsmediatags.Reader(`${location.protocol}//${location.host}${e.fullpath}`))
                .setTagsToRead(['title', 'artist', 'album', 'picture'])
                .read({
                    onSuccess: e => resolve(e.tags),
                    onError: reject,
                })
        );
        previewAudioTitle.value = tags.title;
        previewAudioArtist.value = tags.artist;
        previewAudioAlbum.value = tags.album;
        URL.revokeObjectURL(previewAudioCover.value);
        previewAudioCover.value = tags.picture ? URL.createObjectURL(new Blob([(new Uint8Array(tags.picture.data)).buffer], {type: tags.picture.format})) : null;
    } catch (err) {
        $toast.error(t('toastFailedLoadAudioMetadata', [err.info || err]));
        previewAudioTitle.value = '';
        previewAudioArtist.value = '';
        previewAudioAlbum.value = '';
        URL.revokeObjectURL(previewAudioCover.value);
        previewAudioCover.value = '';
    }
};

const previewFontFamily = `preview-${Math.random().toString(36).substring(2, 10)}`;
const previewFontText = ref('');
const previewFontSize = ref(display.smAndUp.value ? (display.mdAndUp.value ? 32 : 24) : 16);
const previewFontWeight = ref(400);
const previewFontItalic = ref(false);
const previewFontStyleElement = document.createElement('style');
onMounted(() => document.head.appendChild(previewFontStyleElement));
watch(previewItem, () => {
    if (previewMode.value !== 'font' || !previewItem.value.fullpath) return;
    previewFontStyleElement.innerHTML = `@font-face{font-family:${previewFontFamily};src:url(${previewItem.value.fullpath})}@font-face{font-family:"Adobe NotDef";src:url(${NotDefFont})}`;
});

const previewExternalViewSrc = ref('');
const previewExternalEditSrc = ref('');
watch(previewItem, async () => {
    if (!externalViewer || !['office', 'drawio', 'photopea'].includes(previewMode.value) || !previewItem.value.fullpath) return;
    previewExternalViewSrc.value = '';
    previewExternalEditSrc.value = '';
    const link = await getLinkWithToken(previewItem.value);
    switch (previewMode.value) {
        case 'office':
            previewExternalViewSrc.value = `https://view.officeapps.live.com/op/view.aspx?src=${encodeURIComponent(link)}`;
            break;
        case 'drawio':
            previewExternalViewSrc.value = `https://app.diagrams.net/?lightbox=1#U${encodeURIComponent(link)}`;
            previewExternalEditSrc.value = `https://app.diagrams.net/#U${encodeURIComponent(link)}`;
            break;
        case 'photopea':
            // https://www.photopea.com/api/
            previewExternalViewSrc.value = `https://www.photopea.com/#${encodeURIComponent(JSON.stringify({
                files: [link],
                environment: {
                    vmode: 2,
                    intro: false,
                },
            }))}`;
            previewExternalEditSrc.value = `https://www.photopea.com/#${encodeURIComponent(JSON.stringify({
                files: [link],
            }))}`;
            break;
    }
});

/**
 * @param {PathItem} p
 * @param {[PointerEvent]} e
 */
const filenameClickPreview = (p, e) => {
    if (!preferPreview) return;
    previewItem.value = null;
    if (previewableImageExts.has(p.ext)) {
        previewMode.value = 'image';
        previewItem.value = p;
    } else if (previewableVideoExts.has(p.ext)) {
        previewMode.value = 'video';
        previewItem.value = p;
        updateVideoSubtitles(p);
    } else if (previewableAudioExts.has(p.ext)) {
        previewMode.value = 'audio';
        previewItem.value = p;
        updateAudioTags(p);
        previewAudioDuration.value = 0;
    } else if (p.ext === 'pdf') {
        previewMode.value = 'pdf';
        previewItem.value = p;
    } else if (previewableTextFilenames.has(p.filename.toLowerCase()) || previewableTextExts.has(p.ext) || codeLanguageTable[p.ext]) {
        previewMode.value = 'text';
        previewItem.value = p;
        previewContent.value = '';
        updatePreviewContent();
    } else if (reviewableFontExts.has(p.ext)) {
        previewMode.value = 'font';
        previewItem.value = p;
    } else if (externalViewer) {
        if (previewableOfficeExts.has(p.ext) && p.size <= 10485760 && !isLocal) {
            previewMode.value = 'office';
            previewItem.value = p;
        } else if (previewableDrawioExts.has(p.ext) && !isLocal) {
            previewMode.value = 'drawio';
            previewItem.value = p;
        } else if (previewablePhotopeaExts.has(p.ext)) {
            previewMode.value = 'photopea';
            previewItem.value = p;
        }
    }
    if (previewItem.value) {
        previewDialog.value = true;
        if (e) e.preventDefault();
    }
};

</script>
