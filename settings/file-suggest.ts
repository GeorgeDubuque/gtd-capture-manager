// ***************************************************************************************
// *    Title: obsidian-periodic-notes/file-suggest.ts
// *    Author: Liam Cain https://github.com/liamcain
// *    Date: 2021
// *    Code version: Latest commit c8b1040 on 31 Mar 2021
// *    Availability: https://github.com/liamcain/obsidian-periodic-notes
// *
// ***************************************************************************************
import MyPlugin from 'main';
import { TAbstractFile, TFolder, TFile } from 'obsidian';

import { TextInputSuggest } from './suggest';

export enum FileSuggestMode {
	TemplateFiles,
	ScriptFiles,
}

export class FileSuggest extends TextInputSuggest<TFile> {
	constructor(
		public inputEl: HTMLInputElement,
		private plugin: MyPlugin,
		private folder_path: string
	) {
		super(plugin.app, inputEl);
	}

	get_error_msg(mode: FileSuggestMode): string {
		switch (mode) {
			case FileSuggestMode.TemplateFiles:
				return `Templates folder doesn't exist`;
			case FileSuggestMode.ScriptFiles:
				return `User Scripts folder doesn't exist`;
		}
	}

	getSuggestions(input_str: string): TFile[] {
		var folder = this.app.vault.getFolderByPath(this.folder_path)
		console.log(this.folder_path)

		if (folder == null) return [];

		var all_files = folder.children;

		const files: TFile[] = [];
		const lower_input_str = input_str.toLowerCase();

		all_files.forEach((file: TAbstractFile) => {
			if (
				file instanceof TFile &&
				file.extension === "md" &&
				file.path.toLowerCase().contains(lower_input_str)
			) {
				files.push(file);
			}
		});

		return files.slice(0, 1000);
	}

	renderSuggestion(file: TFile, el: HTMLElement): void {
		el.setText(file.path);
	}

	selectSuggestion(file: TFile): void {
		this.inputEl.value = file.path;
		this.inputEl.trigger("input");
		this.close();
	}
}

export class FolderSuggest extends TextInputSuggest<TFolder> {
	getSuggestions(inputStr: string): TFolder[] {
		const abstractFiles = this.app.vault.getAllLoadedFiles();
		const folders: TFolder[] = [];
		const lowerCaseInputStr = inputStr.toLowerCase();

		abstractFiles.forEach((folder: TAbstractFile) => {
			if (folder instanceof TFolder && folder.path.toLowerCase().contains(lowerCaseInputStr)) {
				folders.push(folder);
			}
		});

		return folders;
	}

	renderSuggestion(file: TFolder, el: HTMLElement): void {
		el.setText(file.path);
	}

	selectSuggestion(file: TFolder): void {
		this.inputEl.value = file.path;
		this.inputEl.trigger('input');
		this.close();
	}
}
