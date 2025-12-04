// Background service worker
// Handles window creation for the detached widget mode

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === 'openWidget') {
        chrome.windows.create({
            url: 'popup.html?mode=widget',
            type: 'popup',
            width: 250,
            height: 250,
            focused: true
        });
    }
});
