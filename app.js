const RPC_URL = "https://rpc.testnet.arc.network";
const EXPLORER_API = "https://testnet.arcscan.app/api";

const elements = {
    addressInput: document.getElementById('addressInput'),
    searchBtn: document.getElementById('searchBtn'),
    loader: document.getElementById('loader'),
    timelineSection: document.getElementById('timelineSection'),
    timelineContainer: document.getElementById('timelineContainer'),
    profileBrief: document.getElementById('profileBrief'),
    displayAddress: document.getElementById('displayAddress'),
    balanceInfo: document.getElementById('balanceInfo'),
    analyticsDashboard: document.getElementById('analyticsDashboard'),
    statTxs: document.getElementById('statTxs'),
    statVolume: document.getElementById('statVolume'),
    statAge: document.getElementById('statAge'),
    statRank: document.getElementById('statRank'),
    rankWatermark: document.getElementById('rankWatermark'),
    timelineProgress: document.getElementById('timelineProgress')
};

elements.searchBtn.addEventListener('click', () => {
    const address = elements.addressInput.value.trim();
    if (address && address.startsWith('0x')) {
        startJourney(address);
    } else {
        alert("Please enter a valid Arc address.");
    }
});

async function startJourney(address) {
    // UI Reset
    elements.loader.style.display = 'block';
    elements.timelineSection.classList.remove('active');
    elements.timelineContainer.innerHTML = '';
    elements.profileBrief.style.display = 'none';

    try {
        // Parallel fetch: Balance and History
        const [balance, history] = await Promise.all([
            fetchBalance(address),
            fetchHistory(address)
        ]);

        elements.loader.style.display = 'none';
        // Theme & Identity
        updateTheme(address);
        const arcName = await resolveArcIdentity(address);

        // Update Analytics
        updateAnalytics(history);
        elements.analyticsDashboard.style.display = 'block';
        drawSparkline(history);

        // Show Profile Brief
        elements.profileBrief.style.display = 'block';
        elements.displayAddress.textContent = arcName || shortenAddress(address);
        elements.balanceInfo.textContent = `${balance} USDC Wallet Balance`;

        // Process Milestones
        const milestones = processMilestones(address, history);
        
        // Render Timeline
        renderTimeline(milestones);
        elements.timelineSection.classList.add('active');
        
        // Setup Interactions
        setupObservers();

    } catch (error) {
        console.error("Journey failed:", error);
        elements.loader.style.display = 'none';
        alert("The Arc Network is being shy. Please try again later.");
    }
}

async function fetchBalance(address) {
    try {
        const response = await fetch(RPC_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                jsonrpc: "2.0",
                method: "eth_getBalance",
                params: [address, "latest"],
                id: 1
            })
        });
        const data = await response.json();
        const wei = parseInt(data.result, 16);
        return (wei / 1e18).toFixed(4);
    } catch (e) {
        return "0.0000";
    }
}

async function fetchHistory(address) {
    const url = `${EXPLORER_API}?module=account&action=txlist&address=${address}&sort=asc`;
    const response = await fetch(url);
    const data = await response.json();
    return data.result || [];
}

const svgIcons = {
    genesis: `<svg class="milestone-icon" viewBox="0 0 24 24"><path d="M12 22c-4-4-4-10 0-14 4 4 4 10 0 14z"/><path d="M12 22V8"/><path d="M12 15c-3-2-3-6 0-8"/></svg>`,
    current: `<svg class="milestone-icon" viewBox="0 0 24 24"><path d="M2 12h4l3-9 5 18 3-9h5"/></svg>`,
    vision: `<svg class="milestone-icon" viewBox="0 0 24 24"><path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"/></svg>`,
    traveler: `<svg class="milestone-icon" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/><path d="M2 12h20"/></svg>`,
    footprint: `<svg class="milestone-icon" viewBox="0 0 24 24"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>`
};

function processMilestones(address, txs) {
    const milestones = [];
    
    if (txs.length === 0) {
        milestones.push({
            date: "Today",
            title: "A New Beginning",
            desc: "Your address has just appeared on the Arc horizon. No history yet, but the future is wide open.",
            icon: svgIcons.genesis
        });
        return milestones;
    }

    // 1. Genesis Milestone
    const firstTx = txs[0];
    milestones.push({
        date: formatDate(firstTx.timeStamp),
        title: "Contract Genesis",
        desc: `Initialization sequence complete. Network footprint established with a payload of ${formatValue(firstTx.value)} USDC.`,
        icon: svgIcons.genesis,
        tx: firstTx
    });

    // 2. High Value Transaction
    const bigTx = txs.find(tx => parseInt(tx.value) > 100 * 1e18);
    if (bigTx) {
        milestones.push({
            date: formatDate(bigTx.timeStamp),
            title: "Liquidity Event",
            desc: "Significant capital routing detected. A high-value transfer was executed across the Arc protocol.",
            icon: svgIcons.current,
            tx: bigTx
        });
    }

    // 3. Contract Creation
    const deployTx = txs.find(tx => tx.to === "" || tx.contractAddress !== "");
    if (deployTx) {
        milestones.push({
            date: formatDate(deployTx.timeStamp),
            title: "Protocol Architect",
            desc: "Smart contract deployment confirmed. A new decentralized primitive has been written to the ledger.",
            icon: svgIcons.vision,
            tx: deployTx
        });
    }

    // 4. Activity Peak
    if (txs.length > 10) {
        const lastTx = txs[txs.length - 1];
        milestones.push({
            date: formatDate(lastTx.timeStamp),
            title: "High Frequency Node",
            desc: `Network utilization is high. With ${txs.length} total state changes, this address is a highly active participant.`,
            icon: svgIcons.traveler
        });
    }

    // 5. Recent Activity
    const lastTx = txs[txs.length - 1];
    if (lastTx !== firstTx && txs.length < 10) {
        milestones.push({
            date: formatDate(lastTx.timeStamp),
            title: "Latest State Change",
            desc: "The most recent block validation involving this address. Monitoring ongoing network activity.",
            icon: svgIcons.footprint
        });
    }

    return milestones;
}

function updateAnalytics(txs) {
    const totalTxs = txs.length;
    let totalVolume = 0;
    txs.forEach(tx => {
        totalVolume += parseFloat(tx.value) / 1e18;
    });

    elements.statTxs.textContent = totalTxs;
    elements.statVolume.textContent = totalVolume.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

    if (totalTxs > 0) {
        const firstDate = new Date(txs[0].timeStamp * 1000);
        const diffDays = Math.floor((new Date() - firstDate) / (1000 * 60 * 60 * 24));
        elements.statAge.textContent = diffDays === 0 ? "Today" : `${diffDays} Days`;
        
        let rank = "L0_Observer";
        if (totalTxs > 50) rank = "L3_Validator";
        else if (totalTxs > 20) rank = "L2_Operator";
        else if (totalTxs > 5) rank = "L1_Node";
        
        elements.statRank.textContent = rank;
        elements.rankWatermark.textContent = rank;
    }
}

function renderTimeline(milestones) {
    elements.timelineContainer.innerHTML = milestones.map((m, i) => `
        <div class="milestone fade-in" style="animation-delay: ${0.2 * (i + 1)}s;">
            <div class="milestone-node"></div>
            <div class="milestone-content">
                <div class="milestone-date">${m.date}</div>
                <h3 class="milestone-title">${m.icon} ${m.title}</h3>
                <p class="milestone-desc">${m.desc}</p>
                
                ${m.tx ? `
                <div class="milestone-meta">
                    <div class="meta-item">
                        <span>Energy (Gas)</span>
                        <span>${m.tx.gasUsed || 'N/A'}</span>
                    </div>
                    <div class="meta-item">
                        <span>Marker (Block)</span>
                        <span>${m.tx.blockNumber}</span>
                    </div>
                    <div class="meta-item">
                        <span>Record (Hash)</span>
                        <a href="https://testnet.arcscan.app/tx/${m.tx.hash}" target="_blank" class="meta-link">${shortenHash(m.tx.hash)}</a>
                    </div>
                </div>
                ` : ''}
            </div>
        </div>
    `).join('');
}

function shortenHash(hash) {
    return `${hash.substring(0, 10)}...`;
}

function formatDate(timestamp) {
    const date = new Date(timestamp * 1000);
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function formatValue(wei) {
    return (parseInt(wei) / 1e18).toFixed(2);
}

function shortenAddress(addr) {
    return `${addr.substring(0, 6)}...${addr.substring(addr.length - 4)}`;
}

// --- Premium UI Features --- //

function updateTheme(address) {
    // Generate a hue (0-360) based on the address string
    let hash = 0;
    for (let i = 0; i < address.length; i++) {
        hash = address.charCodeAt(i) + ((hash << 5) - hash);
    }
    // Limit to cool/cyber hues: Cyans (180), Blues (220), Purples (280), Toxic Greens (120)
    const baseHues = [120, 180, 220, 280, 310];
    const hue = baseHues[Math.abs(hash) % baseHues.length];
    
    document.documentElement.style.setProperty('--theme-h', hue);
    document.documentElement.style.setProperty('--theme-s', '100%');
    document.documentElement.style.setProperty('--theme-l', '60%');
}

async function resolveArcIdentity(address) {
    // Simulated Arc Network identity resolution (.arc domain)
    // In production, this would call a registry contract on Arc Testnet
    return new Promise((resolve) => {
        setTimeout(() => {
            const sum = address.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
            if (sum % 3 === 0) {
                // 1/3 chance to have a domain for testing
                const prefixes = ["alpha", "sigma", "deployer", "sys", "0xcore"];
                resolve(`${prefixes[sum % prefixes.length]}.arc`);
            } else {
                resolve(null);
            }
        }, 400); // Simulate network latency
    });
}

function drawSparkline(txs) {
    const canvas = document.getElementById('volumeChart');
    if (!canvas || txs.length === 0) return;
    
    const ctx = canvas.getContext('2d');
    canvas.width = canvas.parentElement.clientWidth;
    canvas.height = canvas.parentElement.clientHeight;
    
    const width = canvas.width;
    const height = canvas.height;
    
    ctx.clearRect(0, 0, width, height);
    
    // Get daily volumes
    const volumes = txs.map(tx => parseFloat(tx.value) / 1e18);
    const maxVol = Math.max(...volumes, 1);
    
    ctx.beginPath();
    ctx.moveTo(0, height);
    
    const step = width / Math.max(volumes.length - 1, 1);
    
    volumes.forEach((vol, i) => {
        const x = i * step;
        const y = height - (vol / maxVol) * height;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
    });
    
    ctx.strokeStyle = getComputedStyle(document.documentElement).getPropertyValue('--accent-primary').trim();
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
    
    // Add gradient fill
    ctx.lineTo(width, height);
    ctx.lineTo(0, height);
    const gradient = ctx.createLinearGradient(0, 0, 0, height);
    gradient.addColorStop(0, ctx.strokeStyle.replace('hsl', 'hsla').replace(')', ', 0.5)'));
    gradient.addColorStop(1, ctx.strokeStyle.replace('hsl', 'hsla').replace(')', ', 0)'));
    ctx.fillStyle = gradient;
    ctx.fill();
}

function setupObservers() {
    // 1. Intersection Observer for Milestones
    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('in-view');
            }
        });
    }, { threshold: 0.2 });

    document.querySelectorAll('.milestone').forEach(el => observer.observe(el));

    // 2. Scroll Progress Line
    window.addEventListener('scroll', () => {
        const docHeight = document.documentElement.scrollHeight - document.documentElement.clientHeight;
        const scrolled = (window.scrollY / docHeight) * 100;
        if (elements.timelineProgress) {
            elements.timelineProgress.style.height = `${scrolled}%`;
        }
    });
}
