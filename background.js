const URL_ = chrome.runtime.getURL('app.html');
async function openApp() {
  const tabs = await chrome.tabs.query({});
  const t = tabs.find(x => x.url && x.url.startsWith(URL_));
  if (t) { await chrome.tabs.update(t.id, { active: true }); await chrome.windows.update(t.windowId, { focused: true }); }
  else await chrome.tabs.create({ url: URL_ });
}
chrome.action.onClicked.addListener(openApp);                          // toolbar icon
chrome.omnibox.onInputEntered.addListener(openApp);                    // type "tm" + Space + Enter in the address bar
chrome.commands.onCommand.addListener(c => { if (c === 'open-app') openApp(); }); // Alt+Shift+T
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({ id: 'tm', title: 'Open Tuition Manager', contexts: ['action', 'page'] });
  openApp();                                                           // opens once right after install
});
chrome.contextMenus.onClicked.addListener(openApp);                    // right-click menu
