class CustomHeader extends HTMLElement {
    connectedCallback() {
        this.attachShadow({ mode: 'open' });
        this.shadowRoot.innerHTML = `
            <style>
                header {
                    background: linear-gradient(135deg, #2c2c2c, #3a3a3a);
                    padding: 12px;
                    text-align: center;
                    font-weight: 600;
                    font-size: 1.3em;
                    box-shadow: 0 2px 8px rgba(0,0,0,0.3);
                }
            </style>
        `;
    }
}

customElements.define('custom-header', CustomHeader);