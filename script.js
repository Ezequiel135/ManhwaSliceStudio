// Configurar PDF.js
if (typeof pdfjsLib !== 'undefined') {
    pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.7.76/pdf.worker.min.js';
}

// Variáveis globais
let upload = document.getElementById('upload'),
    pagesContainer = document.getElementById('pagesContainer'),
    topCuts = document.getElementById('topCuts'),
    sidebar = document.getElementById('sidebar'),
    toggleSidebar = document.getElementById('toggleSidebar'),
    nextPageBtn = document.getElementById('nextPageBtn');

let canvasData = [], currentPageIndex = 0;

// Estado da aplicação
const state = {
    isDrawing: false,
    tempRect: null,
    currentData: null
};

// Toggle da barra lateral
toggleSidebar.addEventListener('click', () => {
    sidebar.classList.toggle('opacity-0');
    sidebar.classList.toggle('pointer-events-none');
    
    // Animação do ícone
    const icon = toggleSidebar.querySelector('i');
    if (sidebar.classList.contains('opacity-0')) {
        icon.style.transform = 'rotate(0deg)';
    } else {
        icon.style.transform = 'rotate(45deg)';
    }
});

// Upload de arquivos
upload.addEventListener('change', async (e) => {
    const files = Array.from(e.target.files);
    showLoading(true);
    
    for (const file of files) {
        try {
            if (file.type === 'application/pdf') {
                await processPDF(file);
            } else if (file.type.startsWith('image/')) {
                await processImage(file);
            }
        } catch (error) {
            console.error('Erro ao processar arquivo:', error);
            showNotification(`❌ Erro ao processar ${file.name}: ${error.message}`, 'error');
        }
    }
    
    upload.value = '';
    showLoading(false);
    updateTopCuts();
});

// Processar PDF
async function processPDF(file) {
    if (typeof pdfjsLib === 'undefined') {
        throw new Error('Biblioteca PDF.js não está disponível');
    }
    
    const arrayBuffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({data: arrayBuffer}).promise;
    
    for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const viewport = page.getViewport({scale: 2});
        const renderCanvas = document.createElement('canvas');
        const ctx = renderCanvas.getContext('2d');
        renderCanvas.width = viewport.width;
        renderCanvas.height = viewport.height;
        
        await page.render({canvasContext: ctx, viewport}).promise;
        
        await createCanvasFromImage(renderCanvas.toDataURL(), i);
    }
}

// Processar imagem
async function processImage(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = async (e) => {
            try {
                await createCanvasFromImage(e.target.result);
                resolve();
            } catch (error) {
                reject(error);
            }
        };
        reader.onerror = () => reject(new Error('Falha ao ler arquivo'));
        reader.readAsDataURL(file);
    });
}

// Criar canvas a partir de imagem
async function createCanvasFromImage(imageSrc, pageIndex = null) {
    return new Promise((resolve) => {
        const img = new Image();
        img.src = imageSrc;
        img.onload = () => {
            const wrapper = document.createElement('div');
            wrapper.className = 'page-wrapper mb-6';
            
            const canvas = document.createElement('canvas');
            const maxWidth = pagesContainer.clientWidth - 20;
            const scale = Math.min(maxWidth / img.width, 1);
            
            canvas.width = img.width * scale;
            canvas.height = img.height * scale;
            
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            
            wrapper.appendChild(canvas);
            pagesContainer.appendChild(wrapper);
            
            const data = {
                canvas,
                ctx,
                img,
                rectangles: [],
                cutActive: true,
                scale,
                pageIndex: pageIndex || canvasData.length + 1
            };
            
            canvasData.push(data);
            addCanvasListeners(canvas, data);
            drawCanvas(data);
            resolve();
        };
    });
}

// Adicionar listeners ao canvas
function addCanvasListeners(canvas, data) {
    // Mouse events
    canvas.addEventListener('mousedown', (e) => startDraw(e, data));
    canvas.addEventListener('mousemove', (e) => moveDraw(e, data));
    canvas.addEventListener('mouseup', (e) => endDraw(e, data));
    canvas.addEventListener('mouseleave', (e) => {
        if (state.isDrawing) endDraw(e, data);
    });
    
    // Touch events
    canvas.addEventListener('touchstart', (e) => {
        e.preventDefault();
        startDraw(e.touches[0], data);
    });
    canvas.addEventListener('touchmove', (e) => {
        e.preventDefault();
        moveDraw(e.touches[0], data);
    });
    canvas.addEventListener('touchend', (e) => {
        e.preventDefault();
        endDraw(e, data);
    });
}

// Obter posição no canvas
function getPos(e, canvas) {
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (canvas.width / rect.width);
    const y = (e.clientY - rect.top) * (canvas.height / rect.height);
    return {x, y};
}

// Iniciar desenho
function startDraw(e, data) {
    state.currentData = data;
    const pos = getPos(e, data.canvas);
    state.tempRect = {
        x: pos.x / data.scale,
        y: pos.y / data.scale,
        w: 0,
        h: 0
    };
    state.isDrawing = true;
}

// Mover desenho
function moveDraw(e, data) {
    if (!state.isDrawing || !state.tempRect) return;
    
    const pos = getPos(e, data.canvas);
    state.tempRect.w = pos.x / data.scale - state.tempRect.x;
    state.tempRect.h = pos.y / data.scale - state.tempRect.y;
    
    drawCanvas(state.currentData);
}

// Finalizar desenho
function endDraw(e, data) {
    if (!state.isDrawing || !state.tempRect) return;
    
    // Normalizar retângulo
    if (state.tempRect.w < 0) {
        state.tempRect.x += state.tempRect.w;
        state.tempRect.w = Math.abs(state.tempRect.w);
    }
    if (state.tempRect.h < 0) {
        state.tempRect.y += state.tempRect.h;
        state.tempRect.h = Math.abs(state.tempRect.h);
    }
    
    // Adicionar apenas se tiver tamanho mínimo
    if (state.tempRect.w > 10 && state.tempRect.h > 10) {
        state.currentData.rectangles.push({...state.tempRect});
    }
    
    state.tempRect = null;
    state.isDrawing = false;
    drawCanvas(state.currentData);
    updateTopCuts();
}

// Desenhar canvas
function drawCanvas(data) {
    const {canvas, ctx, img, rectangles, scale} = data;
    
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    
    // Desenhar retângulos existentes
    rectangles.forEach(rect => {
        ctx.strokeStyle = '#10b981';
        ctx.lineWidth = 3;
        ctx.strokeRect(rect.x * scale, rect.y * scale, rect.w * scale, rect.h * scale);
    });
    
    // Desenhar retângulo temporário
    if (state.tempRect && data === state.currentData) {
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 5]);
        ctx.strokeRect(
            state.tempRect.x * scale,
            state.tempRect.y * scale,
            state.tempRect.w * scale,
            state.tempRect.h * scale
        );
        ctx.setLineDash([]);
    }
}

// Atualizar miniaturas
function updateTopCuts() {
    topCuts.innerHTML = '';
    
    const allRects = [];
    canvasData.forEach((data, pIndex) => {
        data.rectangles.forEach((rect, rIndex) => {
            allRects.push({data, rect, rIndex, pIndex});
        });
    });
    
    if (allRects.length === 0) {
        topCuts.innerHTML = '<p class="text-gray-500 italic whitespace-nowrap">Recortes aparecerão aqui</p>';
        return;
    }
    
    allRects.forEach(obj => {
        const tempCanvas = document.createElement('canvas');
        tempCanvas.width = obj.rect.w;
        tempCanvas.height = obj.rect.h;
        tempCanvas.getContext('2d').drawImage(
            obj.data.img,
            obj.rect.x, obj.rect.y, obj.rect.w, obj.rect.h,
            0, 0, obj.rect.w, obj.rect.h
        );
        
        const imgEl = document.createElement('img');
        imgEl.src = tempCanvas.toDataURL();
        imgEl.title = `Página ${obj.pIndex + 1} - Recorte ${obj.rIndex + 1}`;
        imgEl.className = 'cursor-pointer transition-all duration-300';
        
        imgEl.addEventListener('click', () => {
            if (confirm('🗑️ Deseja remover este recorte?')) {
                obj.data.rectangles.splice(obj.rIndex, 1);
                drawCanvas(obj.data);
                updateTopCuts();
                showNotification('Recorte removido', 'success');
            }
        });
        
        topCuts.appendChild(imgEl);
    });
}

// Exportar cortes
document.getElementById('cutImages').addEventListener('click', async () => {
    if (canvasData.length === 0 || canvasData.every(d => d.rectangles.length === 0)) {
        showNotification('❌ Nenhum corte disponível!', 'error');
        return;
    }
    
    showLoading(true);
    
    try {
        const zip = new JSZip();
        let totalCuts = 0;
        
        canvasData.forEach((data, i) => {
            data.rectangles.forEach((rect, j) => {
                const tempCanvas = document.createElement('canvas');
                tempCanvas.width = rect.w;
                tempCanvas.height = rect.h;
                tempCanvas.getContext('2d').drawImage(
                    data.img,
                    rect.x, rect.y, rect.w, rect.h,
                    0, 0, rect.w, rect.h
                );
                
                const dataUrl = tempCanvas.toDataURL().split(',')[1];
                zip.file(`pagina_${i + 1}_quadro_${j + 1}.png`, dataUrl, {base64: true});
                totalCuts++;
            });
        });
        
        const content = await zip.generateAsync({type: 'blob'});
        saveAs(content, `cortes_manhwa_${new Date().toISOString().split('T')[0]}.zip`);
        showNotification(`✅ ${totalCuts} cortes exportados com sucesso!`, 'success');
    } catch (error) {
        showNotification('❌ Erro ao exportar: ' + error.message, 'error');
    } finally {
        showLoading(false);
    }
});

// Limpar todos os cortes
document.getElementById('clearCuts').addEventListener('click', () => {
    if (confirm('🗑️ Deseja limpar todos os cortes?')) {
        canvasData.forEach(d => d.rectangles = []);
        canvasData.forEach(drawCanvas);
        updateTopCuts();
        showNotification('Todos os cortes foram removidos', 'success');
    }
});

// Navegar entre páginas
nextPageBtn.addEventListener('click', () => {
    if (canvasData.length === 0) {
        showNotification('❌ Nenhuma página disponível!', 'error');
        return;
    }
    
    currentPageIndex = (currentPageIndex + 1) % canvasData.length;
    const targetCanvas = canvasData[currentPageIndex].canvas;
    
    targetCanvas.scrollIntoView({behavior: 'smooth', block: 'center'});
    targetCanvas.classList.add('glow');
    setTimeout(() => {
        targetCanvas.classList.remove('glow');
    }, 2000);
});

// Salvar projeto
document.getElementById('saveProject').addEventListener('click', () => {
    if (canvasData.length === 0) {
        showNotification('❌ Nenhuma página para salvar!', 'error');
        return;
    }
    
    const project = {
        pages: canvasData.map(d => ({
            imgSrc: d.img.src,
            rectangles: d.rectangles,
            scale: d.scale,
            pageIndex: d.pageIndex
        })),
        timestamp: new Date().toISOString()
    };
    
    const blob = new Blob([JSON.stringify(project, null, 2)], {type: 'application/json'});
    saveAs(blob, `projeto_manhwa_${new Date().toISOString().split('T')[0]}.json`);
    showNotification('💾 Projeto salvo!', 'success');
});

// Carregar projeto
document.getElementById('loadProject').addEventListener('click', () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    
    input.onchange = e => {
        const file = e.target.files[0];
        if (!file) return;
        
        showLoading(true);
        
        const reader = new FileReader();
        reader.onload = ev => {
            try {
                const project = JSON.parse(ev.target.result);
                loadProject(project);
                showNotification('📂 Projeto carregado!', 'success');
            } catch (err) {
                showNotification('❌ Erro ao carregar projeto: ' + err.message, 'error');
            } finally {
                showLoading(false);
            }
        };
        
        reader.readAsText(file);
    };
    
    input.click();
});

// Carregar projeto
async function loadProject(project) {
    pagesContainer.innerHTML = '';
    canvasData = [];
    
    for (const p of project.pages) {
        await createCanvasFromImage(p.imgSrc, p.pageIndex);
        const lastData = canvasData[canvasData.length - 1];
        lastData.rectangles = p.rectangles || [];
        lastData.scale = p.scale;
        drawCanvas(lastData);
    }
    
    updateTopCuts();
}

// Funções auxiliares
function showLoading(show) {
    const btn = document.getElementById('cutImages');
    if (show) {
        btn.disabled = true;
        btn.innerHTML = '<i data-feather="loader" class="w-4 h-4 loading"></i> Processando...';
        feather.replace();
    } else {
        btn.disabled = false;
        btn.innerHTML = '<i data-feather="scissors" class="w-4 h-4"></i> Cortar Quadrinhos';
        feather.replace();
    }
}

function showNotification(message, type = 'info') {
    const notification = document.createElement('div');
    notification.className = `fixed top-20 right-4 px-4 py-3 rounded-lg shadow-lg z-50 transition-all duration-300 transform translate-x-0`;
    
    if (type === 'error') {
        notification.classList.add('bg-red-600');
    } else if (type === 'success') {
        notification.classList.add('bg-green-600');
    } else {
        notification.classList.add('bg-blue-600');
    }
    
    notification.textContent = message;
    document.body.appendChild(notification);
    
    setTimeout(() => {
        notification.classList.add('translate-x-full', 'opacity-0');
        setTimeout(() => notification.remove(), 300);
    }, 3000);
}

// Keyboard shortcuts
document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey) {
        switch(e.key) {
            case 'o':
                e.preventDefault();
                upload.click();
                break;
            case 's':
                e.preventDefault();
                document.getElementById('saveProject').click();
                break;
            case 'l':
                e.preventDefault();
                document.getElementById('loadProject').click();
                break;
        }
    }
});