import { App, Editor, Vault, MarkdownView, Modal, Notice, Plugin, PluginSettingTab, Setting, FileSystemAdapter, TFolder, TAbstractFile, TFile, TextComponent } from 'obsidian';
import { FolderSuggest } from 'settings/file-suggest';
import { text } from 'stream/consumers';
// Remember to rename these classes and interfaces!

interface MyPluginSettings {
	mySetting: string;
	captureFolderPath: string;
}

const DEFAULT_SETTINGS: MyPluginSettings = {
	mySetting: 'default',
	captureFolderPath: 'fuck you'
}

const PROJECT_TEMPLATE_PATH = "Utility/Templates/New note templates/Project.md"
const PROJECTS_FOLDER_PATH = "01 Project Management/Projects/"

async function createNewProject(name: string): Promise<string> {
	return `Hello, ${name}!`;
}

export default class MyPlugin extends Plugin {
	settings: MyPluginSettings;

	async onload() {
		await this.loadSettings();

		// This creates an icon in the left ribbon.
		const ribbonIconEl = this.addRibbonIcon('dice', 'Sample Plugin', (evt: MouseEvent) => {
			// Called when the user clicks the icon.
			new Notice('fuck you :) !');
			new Notice('again');
		});
		// Perform additional things with the ribbon
		ribbonIconEl.addClass('my-plugin-ribbon-class');

		// This adds a status bar item to the bottom of the app. Does not work on mobile apps.
		const statusBarItemEl = this.addStatusBarItem();
		statusBarItemEl.setText('Status Bar Text');

		// This adds a simple command that can be triggered anywhere
		this.addCommand({
			id: 'open-sample-modal-simple',
			name: 'Open sample modal (simple)',
			callback: () => {
				new SampleModal(this.app).open();
			}
		});
		// This adds an editor command that can perform some operation on the current editor instance
		this.addCommand({
			id: 'go-to-next-capture',
			name: 'Go to Next Capture',
			editorCallback: (editor: Editor, view: MarkdownView) => {
				var captureFolder: TFolder | null = this.app.vault.getFolderByPath(this.settings.captureFolderPath);
				console.log(captureFolder?.children);
				captureFolder?.children.forEach((file) => {
					if (file instanceof TFile) {
						this.app.workspace.getLeaf().openFile(file)
						return
					}
				})
			}
		});
		// This adds an editor command that can perform some operation on the current editor instance
		this.addCommand({
			id: 'turn-capture-to-project',
			name: 'Create Project from Capture',
			editorCallback: async (editor: Editor, view: MarkdownView) => {
				var captureFile = this.app.workspace.getActiveFile()
				var captureContents = ""
				if (captureFile) {
					captureContents = await this.app.vault.read(captureFile)
				}
				var capture = captureContents.slice(captureContents.indexOf('-----') + 5)
				console.log(capture)

				var fileName = "notset"
				await new TextInputModal(this.app, "Project Name", async (text) => {
					fileName = text + ".md"
					var projectTemplate: TFile | null = this.app.vault.getFileByPath(PROJECT_TEMPLATE_PATH)
					if (projectTemplate != null) {
						var fileContents = await this.app.vault.read(projectTemplate)
						fileContents += capture

						console.log("file name: ", fileName)
						var newProjectFile = await this.app.vault.create(PROJECTS_FOLDER_PATH + fileName, fileContents)

						var leaf = this.app.workspace.getLeaf();
						await leaf.openFile(newProjectFile);
						if (captureFile) this.app.vault.delete(captureFile);
					}
				}).open();


			}
		});
		// This adds a complex command that can check whether the current state of the app allows execution of the command
		this.addCommand({
			id: 'open-sample-modal-complex',
			name: 'Open sample modal (complex)',
			checkCallback: (checking: boolean) => {
				// Conditions to check
				const markdownView = this.app.workspace.getActiveViewOfType(MarkdownView);
				if (markdownView) {
					// If checking is true, we're simply "checking" if the command can be run.
					// If checking is false, then we want to actually perform the operation.
					if (!checking) {
						new SampleModal(this.app).open();
					}

					// This command will only show up in Command Palette when the check function returns true
					return true;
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
class SampleModal extends Modal {
	constructor(app: App) {
		super(app);
	}

	onOpen() {
		const { contentEl } = this;
		contentEl.setText('Woah!');
	}

	onClose() {
		const { contentEl } = this;
		contentEl.empty();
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

		containerEl.empty();

		new Setting(containerEl)
			.setName('Setting #1')
			.setDesc('It\'s a secret')
			.addText(text => text
				.setPlaceholder('Enter your secret')
				.setValue(this.plugin.settings.mySetting)
				.onChange(async (value) => {
					this.plugin.settings.mySetting = value;
					await this.plugin.saveSettings();
				}));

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
	}
}
