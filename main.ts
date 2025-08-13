import { App, Editor, Vault, MarkdownView, Modal, Notice, Plugin, PluginSettingTab, Setting, FileSystemAdapter, TFolder, TAbstractFile, TFile, TextComponent } from 'obsidian';
import { FolderSuggest, FileSuggest } from 'settings/file-suggest';
import { text } from 'stream/consumers';
// Remember to rename these classes and interfaces!

interface MyPluginSettings {
	templatesFolderPath: string;
	projectTemplatePath: string;
	projectFolderPath: string;
	referenceFolderPath: string;
	captureFolderPath: string;
}

const DEFAULT_SETTINGS: MyPluginSettings = {
	templatesFolderPath: '',
	referenceFolderPath: '',
	projectFolderPath: '',
	projectTemplatePath: '',
	captureFolderPath: ''
}

export default class MyPlugin extends Plugin {
	settings: MyPluginSettings;

	goToNextCapture(): boolean {

		var captureFolder: TFolder | null = this.app.vault.getFolderByPath(this.settings.captureFolderPath);

		if (captureFolder == null) {
			new Notice("Capture folder not found. Please set in the settings.");
			return false;
		}

		if (captureFolder.children.length == 0) {
			new Notice("No more captures to file. Think of some new shit.");
			return true;
		}

		// open the first file in the folder
		captureFolder.children.forEach((file) => {
			if (file instanceof TFile) {
				this.app.workspace.getLeaf().openFile(file)
				return true;
			}
		})

		new Notice("No more captures to file. Think of some new shit.");
		return false;
	}

	async getCaptureContents(captureFile: TFile): Promise<string> {

		var captureContents = ""
		if (captureFile) {
			captureContents = await this.app.vault.read(captureFile)
		} else {
			new Notice("No file currently active please go to a capture file.");
			throw new Error("No file currently active cannot read its contents.");
		}

		if (captureContents == "" || captureContents == null) {
			new Notice("No capture in this file.");
			throw new Error("Some sort of error reading the current capture.");
		}

		var captureText = captureContents.slice(captureContents.indexOf('-----') + 5)
		return captureText;
	}

	async onload() {
		await this.loadSettings();

		// This creates an icon in the left ribbon.
		const ribbonIconEl = this.addRibbonIcon('arrow-big-right', 'Next Capture', (evt: MouseEvent) => {
			this.goToNextCapture();
		});
		// Perform additional things with the ribbon
		ribbonIconEl.addClass('my-plugin-ribbon-class');

		// This adds a status bar item to the bottom of the app. Does not work on mobile apps.
		const statusBarItemEl = this.addStatusBarItem();
		statusBarItemEl.setText('Status Bar Text');

		// This adds an editor command that can perform some operation on the current editor instance
		this.addCommand({
			id: 'next-capture',
			name: 'Next Capture',
			editorCallback: () => {
				this.goToNextCapture();
			}
		});

		// this command assumes you are looking at a capture template file and then removes the
		// header and creates a new project file then the project prompts take over
		this.addCommand({
			id: 'file-capture-as-reference',
			name: 'File Capture as Reference',
			editorCallback: async () => {

				var captureFile = this.app.workspace.getActiveFile()
				if (!captureFile) return;

				var captureContents = await this.getCaptureContents(captureFile);

				// prompt user for does this capture belong to an existing project
				var isExistingReference = await ConfirmationModal.show(this.app, "Does this capture belong to an existing reference?");
				console.log(isExistingReference);

				if (isExistingReference) {
					const referenceFolder: TFolder | null = this.app.vault.getFolderByPath(this.settings.referenceFolderPath);

					//	list all of the project files to user and allow them to select one
					const selectedFile = await FileSelectionModal.show(
						this.app,
						"Select a Reference",
						this.settings.referenceFolderPath
					);

					if (selectedFile) {
						this.app.vault.append(selectedFile, captureContents);
						if (captureFile) this.app.vault.delete(captureFile);
						// Do something with the file
					} else {
						console.log("No file selected");
					}


				} else {
					//	continue creating new project file template
					var fileName = "notset"

					new TextInputModal(this.app, "Reference Name", async (text) => {
						fileName = text + ".md"


						var fileContents = captureContents

						var newReferenceFile = await this.app.vault.create(this.settings.referenceFolderPath + "/" + fileName, fileContents)

						var leaf = this.app.workspace.getLeaf();
						await leaf.openFile(newReferenceFile);

						if (captureFile) this.app.vault.delete(captureFile);
					}).open();

				}
			}
		});

		// this command assumes you are looking at a capture template file and then removes the
		// header and creates a new project file then the project prompts take over
		this.addCommand({
			id: 'file-capture-as-project',
			name: 'File Capture as Project',
			editorCallback: async () => {

				var captureFile = this.app.workspace.getActiveFile()
				if (!captureFile) return;

				var captureContents = await this.getCaptureContents(captureFile);

				// prompt user for does this capture belong to an existing project
				var isExistingProject = await ConfirmationModal.show(this.app, "Does this capture belong to an existing project?");
				console.log(isExistingProject);

				if (isExistingProject) {
					//	get project folder
					const projectFolder: TFolder | null = this.app.vault.getFolderByPath(this.settings.projectFolderPath);
					console.log(projectFolder);

					//	list all of the project files to user and allow them to select one
					const selectedFile = await FileSelectionModal.show(
						this.app,
						"Select a Project",
						this.settings.projectFolderPath
					);

					if (selectedFile) {
						console.log(`Selected: ${selectedFile.name}`);
						console.log(`Path: ${selectedFile.path}`);
						this.app.vault.append(selectedFile, captureContents);
						if (captureFile) this.app.vault.delete(captureFile);
						// Do something with the file
					} else {
						console.log("No file selected");
					}
					//	add to existing project file under notes or something


				} else {
					//	continue creating new project file template
					var fileName = "notset"

					new TextInputModal(this.app, "Project Name", async (text) => {
						fileName = text + ".md"

						var projectTemplate: TFile | null = this.app.vault.getFileByPath(this.settings.projectTemplatePath)

						if (projectTemplate != null) {

							var fileContents = await this.app.vault.read(projectTemplate)
							fileContents += captureContents

							var newProjectFile = await this.app.vault.create(this.settings.projectFolderPath + "/" + fileName, fileContents)

							var leaf = this.app.workspace.getLeaf();
							await leaf.openFile(newProjectFile);

							if (captureFile) this.app.vault.delete(captureFile);
						}
					}).open();

				}
			}
		});

		// This adds a settings tab so the user can configure various aspects of the plugin
		this.addSettingTab(new SampleSettingTab(this.app, this));

		// If the plugin hooks up any global DOM events (on parts of the app that doesn't belong to this plugin)
		// Using this function will automatically remove the event listener when this plugin is disabled.
		this.registerDomEvent(document, 'click', (evt: MouseEvent) => {
			console.log('click', evt);
		});

		// When registering intervals, this function will automatically clear the interval when the plugin is disabled.
		this.registerInterval(window.setInterval(() => console.log('setInterval'), 5 * 60 * 1000));
	}

	onunload() {

	}

	async loadSettings() {
		this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
	}

	async saveSettings() {
		await this.saveData(this.settings);
	}
}
// Modal for prompting file name
class TextInputModal extends Modal {
	inputText: string;
	onSubmit: (text: string) => void;
	prompt: string;

	constructor(app: App, prompt: string, onSubmit: (text: string) => void) {
		super(app);
		this.inputText = '';
		this.onSubmit = onSubmit;
		this.prompt = prompt;
	}

	onOpen() {
		this.titleEl.setText(this.prompt)

		var textInput = new TextComponent(this.contentEl)
			.onChange((value) => {
				this.inputText = value.trim();
			});

		textInput.inputEl.focus()

		// Add Enter key listener
		textInput.inputEl.addEventListener('keydown', (event) => {
			if (event.key === 'Enter') {
				event.preventDefault(); // Prevent default Enter behavior (e.g., new line)
				if (this.inputText) {
					this.onSubmit(this.inputText);
					this.close();
				} else {
					new Notice('Please enter some text.');
				}
			}
		});
	}

	onClose() {
		this.contentEl.empty();
	}
}
class FileSelectionModal extends Modal {
	prompt: string;
	folderPath: string;
	private resolvePromise: (value: TFile | null) => void;
	private promise: Promise<TFile | null>;
	private files: TFile[] = [];
	private filteredFiles: TFile[] = [];
	private selectedIndex: number = 0;
	private fileListEl: HTMLElement;
	private searchInput: HTMLInputElement;

	constructor(app: App, prompt: string, folderPath: string) {
		super(app);
		this.prompt = prompt;
		this.folderPath = folderPath;

		this.promise = new Promise<TFile | null>((resolve) => {
			this.resolvePromise = resolve;
		});

		// Get all files in the specified folder
		this.loadFiles();
	}

	// Static method for easy usage
	static async show(app: App, prompt: string, folderPath: string): Promise<TFile | null> {
		const modal = new FileSelectionModal(app, prompt, folderPath);
		modal.open();
		return modal.promise;
	}

	private loadFiles() {
		const folder = this.app.vault.getAbstractFileByPath(this.folderPath);

		if (folder instanceof TFolder) {
			// Get all files recursively from the folder
			this.files = this.getAllFilesInFolder(folder);
		} else {
			// If folder doesn't exist, get all files in vault
			this.files = this.app.vault.getMarkdownFiles();
		}

		this.filteredFiles = [...this.files];
	}

	private getAllFilesInFolder(folder: TFolder): TFile[] {
		let files: TFile[] = [];

		for (const child of folder.children) {
			if (child instanceof TFile) {
				files.push(child);
			} else if (child instanceof TFolder) {
				// Recursively get files from subfolders
				files = files.concat(this.getAllFilesInFolder(child));
			}
		}

		return files;
	}

	private filterFiles(searchTerm: string) {
		if (!searchTerm) {
			this.filteredFiles = [...this.files];
		} else {
			this.filteredFiles = this.files.filter(file =>
				file.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
				file.path.toLowerCase().includes(searchTerm.toLowerCase())
			);
		}
		this.selectedIndex = 0;
		this.renderFileList();
	}

	private renderFileList() {
		this.fileListEl.empty();

		if (this.filteredFiles.length === 0) {
			this.fileListEl.createEl("div", {
				text: "No files found",
				cls: "file-selection-empty"
			});
			return;
		}

		this.filteredFiles.forEach((file, index) => {
			const fileEl = this.fileListEl.createEl("div", {
				cls: "file-selection-item" + (index === this.selectedIndex ? " is-selected" : "")
			});

			const nameEl = fileEl.createEl("div", {
				text: file.name,
				cls: "file-selection-name"
			});

			const pathEl = fileEl.createEl("div", {
				text: file.path,
				cls: "file-selection-path"
			});

			fileEl.addEventListener("click", () => {
				this.selectFile(file);
			});

			fileEl.addEventListener("mouseenter", () => {
				this.selectedIndex = index;
				this.renderFileList();
			});
		});
	}

	private selectFile(file: TFile) {
		this.resolvePromise(file);
		this.close();
	}

	private navigateSelection(direction: 'up' | 'down') {
		if (this.filteredFiles.length === 0) return;

		if (direction === 'up') {
			this.selectedIndex = Math.max(0, this.selectedIndex - 1);
		} else {
			this.selectedIndex = Math.min(this.filteredFiles.length - 1, this.selectedIndex + 1);
		}

		this.renderFileList();
		this.scrollSelectedIntoView();
	}

	private scrollSelectedIntoView() {
		const selectedEl = this.fileListEl.querySelector('.is-selected') as HTMLElement;
		if (selectedEl) {
			selectedEl.scrollIntoView({ block: 'nearest' });
		}
	}

	onOpen() {
		this.titleEl.setText(this.prompt);

		// Create search input
		const searchContainer = this.contentEl.createDiv("file-selection-search");
		this.searchInput = searchContainer.createEl("input", {
			type: "text",
			placeholder: "Search files...",
			cls: "file-selection-search-input"
		});

		this.searchInput.addEventListener("input", (e) => {
			this.filterFiles((e.target as HTMLInputElement).value);
		});

		// Create file list container
		this.fileListEl = this.contentEl.createDiv("file-selection-list");

		// Create button container
		const buttonContainer = this.contentEl.createDiv("modal-button-container");

		const selectButton = buttonContainer.createEl("button", {
			text: "Select",
			cls: "mod-cta"
		});
		selectButton.addEventListener("click", () => {
			if (this.filteredFiles.length > 0) {
				this.selectFile(this.filteredFiles[this.selectedIndex]);
			}
		});

		const cancelButton = buttonContainer.createEl("button", {
			text: "Cancel"
		});
		cancelButton.addEventListener("click", () => {
			this.resolvePromise(null);
			this.close();
		});

		// Keyboard navigation
		this.contentEl.addEventListener('keydown', (event) => {
			switch (event.key) {
				case 'ArrowUp':
					event.preventDefault();
					this.navigateSelection('up');
					break;
				case 'ArrowDown':
					event.preventDefault();
					this.navigateSelection('down');
					break;
				case 'Enter':
					event.preventDefault();
					if (this.filteredFiles.length > 0) {
						this.selectFile(this.filteredFiles[this.selectedIndex]);
					}
					break;
				case 'Escape':
					event.preventDefault();
					this.resolvePromise(null);
					this.close();
					break;
			}
		});

		// Focus search input and render initial list
		this.searchInput.focus();
		this.renderFileList();

		// Add some basic styling
		this.addStyles();
	}

	private addStyles() {
		// Add some basic CSS if not already present
		if (!document.querySelector('#file-selection-modal-styles')) {
			const style = document.createElement('style');
			style.id = 'file-selection-modal-styles';
			style.textContent = `
				.file-selection-search {
					margin-bottom: 10px;
				}
				.file-selection-search-input {
					width: 100%;
					padding: 8px;
					border: 1px solid var(--background-modifier-border);
					border-radius: 4px;
					background: var(--background-primary);
					color: var(--text-normal);
				}
				.file-selection-list {
					max-height: 300px;
					overflow-y: auto;
					border: 1px solid var(--background-modifier-border);
					border-radius: 4px;
					margin-bottom: 10px;
				}
				.file-selection-item {
					padding: 8px 12px;
					cursor: pointer;
					border-bottom: 1px solid var(--background-modifier-border);
				}
				.file-selection-item:last-child {
					border-bottom: none;
				}
				.file-selection-item:hover,
				.file-selection-item.is-selected {
					background: var(--background-modifier-hover);
				}
				.file-selection-name {
					font-weight: 500;
					color: var(--text-normal);
				}
				.file-selection-path {
					font-size: 0.9em;
					color: var(--text-muted);
					margin-top: 2px;
				}
				.file-selection-empty {
					padding: 20px;
					text-align: center;
					color: var(--text-muted);
				}
			`;
			document.head.appendChild(style);
		}
	}

	onClose() {
		this.contentEl.empty();
		// Ensure promise is resolved if modal closes unexpectedly
		if (this.resolvePromise) {
			this.resolvePromise(null);
		}
	}
}
class ConfirmationModal extends Modal {
	prompt: string;
	private resolvePromise: (value: boolean) => void;
	private promise: Promise<boolean>;

	constructor(app: App, prompt: string) {
		super(app);
		this.prompt = prompt;

		this.promise = new Promise<boolean>((resolve) => {
			this.resolvePromise = resolve;
		});
	}

	// Static method for easy one-liner usage
	static async show(app: App, prompt: string): Promise<boolean> {
		const modal = new ConfirmationModal(app, prompt);
		modal.open();
		return modal.promise;
	}

	onOpen() {
		this.titleEl.setText("Confirmation");

		// Add the question/prompt text
		this.contentEl.createEl("p", { text: this.prompt });

		// Create button container
		const buttonContainer = this.contentEl.createDiv("modal-button-container");

		// Yes button
		const yesButton = buttonContainer.createEl("button", {
			text: "Yes",
			cls: "mod-cta"
		});
		yesButton.addEventListener("click", () => {
			this.resolvePromise(true);
			this.close();
		});

		// No button  
		const noButton = buttonContainer.createEl("button", {
			text: "No"
		});
		noButton.addEventListener("click", () => {
			this.resolvePromise(false);
			this.close();
		});

		noButton.focus();

		this.contentEl.addEventListener('keydown', (event) => {
			if (event.key === 'Enter') {
				event.preventDefault();
				if (document.activeElement === yesButton) {
					this.resolvePromise(true);
				} else {
					this.resolvePromise(false);
				}
				this.close();
			} else if (event.key === 'Escape') {
				event.preventDefault();
				this.resolvePromise(false);
				this.close();
			}
		});
	}

	onClose() {
		this.contentEl.empty();
		// Ensure promise is resolved if modal closes unexpectedly
		if (this.resolvePromise) {
			this.resolvePromise(false);
		}
	}
}

class SampleSettingTab extends PluginSettingTab {
	plugin: MyPlugin;

	constructor(app: App, plugin: MyPlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	display(): void {
		const { containerEl } = this;

		console.log(this.plugin.settings.templatesFolderPath)

		containerEl.empty();
		new Setting(this.containerEl)
			.setName('Project Template Path')
			.addSearch((cb) => {
				new FileSuggest(
					cb.inputEl,
					this.plugin,
					this.plugin.settings.templatesFolderPath
				);
				cb.setPlaceholder("Example: folder1/template_file")
					.setValue(this.plugin.settings.projectTemplatePath)
					.onChange(async (template) => {
						this.plugin.settings.projectTemplatePath = template.trim();
						await this.plugin.saveSettings();
					});
			})

		new Setting(this.containerEl)
			.setName('Templates Folder Path')
			.addSearch((cb) => {
				new FolderSuggest(this.app, cb.inputEl);
				cb.setPlaceholder('Folder')
					.setValue(this.plugin.settings.templatesFolderPath)
					.onChange(async (newFolder) => {
						this.plugin.settings.templatesFolderPath = newFolder.trim();
						await this.plugin.saveSettings();
					});
			})

		new Setting(this.containerEl)
			.setName('Project Folder Path')
			.addSearch((cb) => {
				new FolderSuggest(this.app, cb.inputEl);
				cb.setPlaceholder('Folder')
					.setValue(this.plugin.settings.captureFolderPath)
					.onChange(async (newFolder) => {
						this.plugin.settings.projectFolderPath = newFolder.trim();
						await this.plugin.saveSettings();
					});
			})

		new Setting(this.containerEl)
			.setName('Capture Folder Path')
			.addSearch((cb) => {
				new FolderSuggest(this.app, cb.inputEl);
				cb.setPlaceholder('Folder')
					.setValue(this.plugin.settings.captureFolderPath)
					.onChange(async (newFolder) => {
						this.plugin.settings.captureFolderPath = newFolder.trim();
						await this.plugin.saveSettings();
					});
			})

		new Setting(this.containerEl)
			.setName('Reference Folder Path')
			.addSearch((cb) => {
				new FolderSuggest(this.app, cb.inputEl);
				cb.setPlaceholder('Folder')
					.setValue(this.plugin.settings.referenceFolderPath)
					.onChange(async (newFolder) => {
						this.plugin.settings.referenceFolderPath = newFolder.trim();
						await this.plugin.saveSettings();
					});
			})
	}
}
