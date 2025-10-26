class CustomSidebar extends HTMLElement {
    connectedCallback() {
        this.attachShadow({ mode: 'open' });
        this.shadowRoot.innerHTML = `
            <style>
                #sidebar {
                    position: fixed;
                    top: 0;
                    left: 0;
                    bottom: 0;
                    width: 250px;
                    background: linear-gradient(135deg, #2c2c2c, #252525);
                    padding: 10px;
                    display: flex;
                    flex-direction: column;
                    gap: 8px;
                    overflow-y: auto;
                    z-index: 1000;
                    opacity: 0;
                    pointer-events: none;
                    transition: opacity 0.3s;
                }
                
                #sidebar.visible {
                    opacity: 1;
                    pointer-events: auto;
                }
                
                #sidebar button, #sidebar input {
                    padding: 10px;
                    background: linear-gradient(135deg, #3a3a3a, #4a4a4a);
                    border: none;
                    border-radius: 6px;
                    color: #fff;
                    cursor: pointer;
                    font-weight: 500;
                    transition: all 0.3s ease;
                }
                
                #sidebar button:hover, #sidebar input:hover {
                    background: linear-gradient(135deg, #555, #666);
                }
            </style>
        `;
    }
}

customElements.define('custom-sidebar', CustomSidebar);