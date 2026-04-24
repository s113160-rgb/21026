let gold = 0;
let shopItems = [
    { id: 'MAX_LIVES', name: 'REPAIR', price: 50, desc: '+1 Life' },
    { id: 'ATTACK', name: 'OVERDRIVE', price: 100, desc: '+15 Attack Power' },
    { id: 'FIRE_RATE', name: 'RAPID FIRE', price: 120, desc: 'Faster Shooting' },
    { id: 'SUB_WEAPON', name: 'WING CANNONS', price: 200, desc: 'Upgrade Sub-weapons' }
];
let player;
let enemies = [];
let bullets = [];
let enemyBullets = [];
let items = [];
let coins = []; // Now stores ExpGems and GoldCoins
let particles = [];
let gameState = 'START';
let previousState = 'PLAYING';
let score = 0;
let level = 1;
let energy = 0;
const MAX_ENERGY = 100;
let stars = [];
let boss = null;
let timeScale = 1.0;
let chronoTimer = 0;
let skillOptions = [];

function setup() {
    createCanvas(windowWidth, windowHeight);
    player = new Player();
    for (let i = 0; i < 100; i++) {
        stars.push({
            x: random(width), y: random(height),
            size: random(1, 3), speed: random(0.5, 2)
        });
    }
}

function draw() {
    background(10, 10, 25);
    drawStars();

    if (gameState === 'START') drawStartScreen();
    else if (gameState === 'PLAYING' || gameState === 'BOSS') updateGame();
    else if (gameState === 'SKILL_SELECT') { updateGame(); drawSkillSelect(); }
    else if (gameState === 'SHOP') { updateGame(); drawShop(); }
    else if (gameState === 'LEVEL_UP') drawLevelUp();
    else if (gameState === 'GAMEOVER') drawGameOver();
    else if (gameState === 'WIN') drawWinScreen();
    
    if (chronoTimer > 0) { chronoTimer--; timeScale = 0.2; } else { timeScale = 1.0; }
}

function drawShop() {
    background(0, 150);
    textAlign(CENTER, CENTER);
    fill(255, 215, 0); textSize(40); text("GOLD COIN SHOP [TAB to Exit]", width / 2, 120);
    textSize(20); text(`Current Gold: ${gold}`, width / 2, 160);

    for (let i = 0; i < shopItems.length; i++) {
        let y = 220 + i * 110;
        let canAfford = gold >= shopItems[i].price;
        fill(20, 20, 60, 200); 
        stroke(canAfford ? color(255, 215, 0) : color(100)); 
        strokeWeight(2); 
        rect(width / 2 - 250, y, 500, 90, 15);
        
        fill(255); noStroke(); textSize(26); text(shopItems[i].name, width / 2, y + 30);
        textSize(16); fill(255, 215, 0); text(`${shopItems[i].desc} - ${shopItems[i].price} Gold`, width / 2, y + 65);
        
        if (canAfford) {
            fill(255, 255, 0); text(`Press [${i + 5}] to Buy`, width / 2 - 200, y + 45);
        } else {
            fill(150); text("Not Enough Gold", width / 2 - 200, y + 45);
        }
    }
}

function drawStars() {
    noStroke();
    fill(255, 255, 255, 150);
    for (let star of stars) {
        ellipse(star.x, star.y, star.size);
        star.y += star.speed * timeScale;
        if (star.y > height) star.y = 0;
    }
}

function updateGame() {
    if (gameState === 'SKILL_SELECT' || gameState === 'SHOP') return;

    player.update();
    player.show();

    if (gameState === 'PLAYING') {
        const targetEnemyCount = 8 + level * 2;
        while (enemies.length < targetEnemyCount) {
            enemies.push(new Enemy(floor(random(1, 3))));
        }
    } else if (gameState === 'BOSS') {
        if (!boss) boss = new Boss(isBigBossNext);
        boss.update();
        boss.show();
        if (boss && player.hits(boss)) {
            if (player.kineticPlating) player.breakKineticPlating();
            else player.takeDamage();
        }
    }

    // Update Items & ExpGems / GoldCoins
    let collectionPool = [...items, ...coins];
    for (let i = collectionPool.length - 1; i >= 0; i--) {
        let obj = collectionPool[i];
        obj.update();
        obj.show();
        
        // Magnet Logic (Simplified for XP/Gold)
        if (player.magnetTimer > 0 || (obj instanceof ExpGem && dist(obj.x, obj.y, player.x, player.y) < 150) || (obj instanceof GoldCoin && dist(obj.x, obj.y, player.x, player.y) < 150)) {
            let d = dist(obj.x, obj.y, player.x, player.y);
            let pullRange = player.magnetTimer > 0 ? width : 150;
            if (d < pullRange) {
                obj.x = lerp(obj.x, player.x, 0.15);
                obj.y = lerp(obj.y, player.y, 0.15);
            }
        }

        if (player.hits(obj)) {
            if (obj instanceof Item) player.collectItem(obj);
            else if (obj instanceof ExpGem) { player.xp += 20; score += 5; }
            else if (obj instanceof GoldCoin) { gold += 10; score += 1; }
            
            if (obj instanceof Item) items.splice(items.indexOf(obj), 1);
            else {
                let idx = coins.indexOf(obj);
                if (idx !== -1) coins.splice(idx, 1);
            }
        } else if (obj.offscreen()) {
            if (obj instanceof Item) items.splice(items.indexOf(obj), 1);
            else {
                let idx = coins.indexOf(obj);
                if (idx !== -1) coins.splice(idx, 1);
            }
        }
    }

    // Update Enemies
    for (let i = enemies.length - 1; i >= 0; i--) {
        enemies[i].update();
        enemies[i].show();
        
        if (player.hits(enemies[i])) {
            if (player.kineticPlating) {
                let hitEnemy = enemies[i];
                player.breakKineticPlating();
                // Find index again just in case breakKineticPlating modified the array
                let idx = enemies.indexOf(hitEnemy);
                if (idx !== -1) {
                    enemies.splice(idx, 1);
                }
                continue;
            } else player.takeDamage();
        }

        for (let j = bullets.length - 1; j >= 0; j--) {
            if (enemies[i] && enemies[i].hits(bullets[j])) {
                let damage = player.attackPower; // Use dynamic damage
                if (player.teslaChainTimer > 0) drawTeslaChain(enemies[i].x, enemies[i].y);
                if (player.quantumTimer > 0 && !bullets[j].refracted) bullets[j].refract();
                else bullets.splice(j, 1);

                if (enemies[i].takeDamage(damage)) {
                    createExplosion(enemies[i].x, enemies[i].y, color(255, 50, 50));
                    // Drop XP Gem and Gold Coin
                    coins.push(new ExpGem(enemies[i].x, enemies[i].y));
                    if (random(1) < 0.3) coins.push(new GoldCoin(enemies[i].x, enemies[i].y));
                    
                    let ex = enemies[i].x; let ey = enemies[i].y;
                    enemies.splice(i, 1);
                    score += 10;
                    checkProgression();
                    if (random(1) < 0.2) spawnItem(ex, ey);
                } else {
                    createExplosion(enemies[i].x, enemies[i].y, color(255, 255, 255), 5); // Smaller impact spark
                }
                break;
            }
        }
    }

    for (let i = bullets.length - 1; i >= 0; i--) {
        bullets[i].update();
        bullets[i].show();
        if (bullets[i].offscreen()) bullets.splice(i, 1);
    }

    for (let i = enemyBullets.length - 1; i >= 0; i--) {
        enemyBullets[i].update();
        enemyBullets[i].show();
        if (player.gravityWellTimer > 0) {
            let d = dist(enemyBullets[i].x, enemyBullets[i].y, player.x, player.y);
            if (d < 150) {
                enemyBullets[i].x = lerp(enemyBullets[i].x, player.x, 0.1);
                enemyBullets[i].y = lerp(enemyBullets[i].y, player.y, 0.1);
            }
        }
        if (player.hits(enemyBullets[i])) {
            if (player.shieldActive || player.gravityWellTimer > 0) { energy = min(energy + 5, MAX_ENERGY); enemyBullets.splice(i, 1); }
            else if (player.kineticPlating) { player.breakKineticPlating(); enemyBullets.splice(i, 1); }
            else player.takeDamage();
            continue;
        }
        if (enemyBullets[i].offscreen()) enemyBullets.splice(i, 1);
    }

    for (let i = particles.length - 1; i >= 0; i--) {
        particles[i].update();
        particles[i].show();
        if (particles[i].finished()) particles.splice(i, 1);
    }

    if (gameState === 'BOSS' && boss) {
        for (let j = bullets.length - 1; j >= 0; j--) {
            if (boss && boss.hits(bullets[j])) {
                let damage = player.attackPower;
                if (player.teslaChainTimer > 0) damage *= 1.5; // Bonus damage
                boss.hp -= damage;
                bullets.splice(j, 1);
                if (boss.hp <= 0) {
                    createExplosion(boss.x, boss.y, color(255, 255, 0), 50);
                    boss = null;
                    gameState = 'PLAYING';
                    score += 500; // Bonus for boss kill
                    break; // Important: Stop processing bullets for this frame
                }
            }
        }
        if (boss) drawBossHealth();
    }
    drawUI();
}

function generateSkillOptions() {
    const allSkills = [
        { id: 'FIRE_RATE', name: 'RAPID FIRE', desc: 'Increases attack speed' },
        { id: 'MAX_LIVES', name: 'REPAIR', desc: 'Gain +1 Life' },
        { id: 'SUB_WEAPON', name: 'WING CANNONS', desc: 'Upgrade sub-weapons' },
        { id: 'SHIELD_BUFF', name: 'TECH UP', desc: 'Faster shield cooldown' },
        { id: 'MAGNET_BUFF', name: 'XP MAGNET', desc: 'Wider XP collection range' },
        { id: 'ATTACK', name: 'OVERDRIVE', desc: 'Increase bullet damage (+15)' }
    ];
    skillOptions = [];
    let pool = [...allSkills];
    for (let i = 0; i < 3; i++) {
        let idx = floor(random(pool.length));
        skillOptions.push(pool.splice(idx, 1)[0]);
    }
}

function drawSkillSelect() {
    background(0, 150);
    textAlign(CENTER, CENTER);
    fill(0, 255, 255); textSize(40); text("LEVEL UP! CHOOSE A SKILL", width / 2, 150);
    for (let i = 0; i < skillOptions.length; i++) {
        let y = 250 + i * 110;
        fill(20, 20, 60, 200); stroke(0, 255, 255); strokeWeight(2); rect(width / 2 - 250, y, 500, 90, 15);
        fill(255); noStroke(); textSize(26); text(skillOptions[i].name, width / 2, y + 30);
        textSize(16); fill(0, 255, 255); text(skillOptions[i].desc, width / 2, y + 65);
        fill(255, 255, 0); text(`Press [${i + 1}]`, width / 2 - 200, y + 45);
    }
}

function spawnItem(x, y) {
    const types = ['QUANTUM', 'TESLA', 'WINGMEN', 'GRAVITY', 'CHRONO', 'KINETIC', 'MAGNET', 'SUPPLY'];
    items.push(new Item(x, y, random(types)));
}

function drawTeslaChain(sx, sy) {
    stroke(100, 200, 255);
    strokeWeight(3);
    for (let i = enemies.length - 1; i >= 0; i--) {
        if (dist(sx, sy, enemies[i].x, enemies[i].y) < 200) {
            line(sx, sy, enemies[i].x, enemies[i].y);
            createExplosion(enemies[i].x, enemies[i].y, color(100, 200, 255), 5);
            if (enemies[i].takeDamage(15)) { // Tesla damage
                coins.push(new ExpGem(enemies[i].x, enemies[i].y));
                enemies.splice(i, 1);
                score += 5;
            }
        }
    }
}

class Player {
    constructor() {
        this.x = width / 2; this.y = height - 100; this.r = 20;
        this.lives = 3; this.invincibleTimer = 0;
        this.shieldActive = false; this.shieldCooldownTimer = 0; this.shieldActiveTimer = 0;
        this.MAX_SHIELD_DURATION = 180; this.SHIELD_COOLDOWN = 300;
        this.shootTimer = 0; this.shootInterval = 10;
        this.xp = 0; this.xpLevel = 1; this.xpToNext = 100;
        this.subWeaponLevel = 0;
        this.quantumTimer = 0; this.teslaChainTimer = 0; this.wingmenTimer = 0;
        this.gravityWellTimer = 0; this.magnetTimer = 0; this.kineticPlating = false;
        this.attackPower = 25;
    }
    update() {
        if (gameState !== 'PLAYING' && gameState !== 'BOSS') return;
        if (keyIsDown(LEFT_ARROW)) this.x -= 7; if (keyIsDown(RIGHT_ARROW)) this.x += 7;
        if (keyIsDown(UP_ARROW)) this.y -= 7; if (keyIsDown(DOWN_ARROW)) this.y += 7;
        this.x = constrain(this.x, this.r, width - this.r); this.y = constrain(this.y, this.r, height - this.r);
        if (this.invincibleTimer > 0) this.invincibleTimer--;
        if (keyIsDown(32)) {
            if (this.shootTimer <= 0) {
                if (energy >= MAX_ENERGY) fireMegaBeam(); else this.shoot();
                this.shootTimer = this.shootInterval;
            }
        }
        if (this.shootTimer > 0) this.shootTimer--;
        if (!this.shieldActive && this.shieldCooldownTimer <= 0 && keyIsDown(SHIFT)) { this.shieldActive = true; this.shieldActiveTimer = 0; }
        if (this.shieldActive) {
            this.shieldActiveTimer++;
            if (this.shieldActiveTimer >= this.MAX_SHIELD_DURATION) { this.shieldActive = false; this.shieldCooldownTimer = this.SHIELD_COOLDOWN; }
        } else if (this.shieldCooldownTimer > 0) { this.shieldCooldownTimer--; }
        if (this.xp >= this.xpToNext) this.triggerLevelUp();
        if (this.quantumTimer > 0) this.quantumTimer--; if (this.teslaChainTimer > 0) this.teslaChainTimer--;
        if (this.wingmenTimer > 0) { this.wingmenTimer--; if (frameCount % 20 === 0) this.fireWingmenWaves(); }
        if (this.gravityWellTimer > 0) this.gravityWellTimer--; if (this.magnetTimer > 0) this.magnetTimer--;
        if (this.subWeaponLevel > 0 && frameCount % 30 === 0) this.fireSubWeapon();
    }
    triggerLevelUp() { this.xp -= this.xpToNext; this.xpLevel++; this.xpToNext = floor(this.xpToNext * 1.5); gameState = 'SKILL_SELECT'; generateSkillOptions(); }
    applySkill(skillType, shouldSwitchState = true) {
        switch(skillType) {
            case 'FIRE_RATE': this.shootInterval = max(4, this.shootInterval - 2); break;
            case 'MAX_LIVES': this.lives++; break;
            case 'SUB_WEAPON': this.subWeaponLevel = min(this.subWeaponLevel + 2, 4); break;
            case 'SHIELD_BUFF': this.SHIELD_COOLDOWN = max(60, this.SHIELD_COOLDOWN - 60); break;
            case 'MAGNET_BUFF': this.magnetTimer = Infinity; break; // Permanent magnet
            case 'ATTACK': this.attackPower += 15; break;
        }
        if (shouldSwitchState) gameState = 'PLAYING';
    }
    show() {
        if (this.invincibleTimer % 10 > 5) return;
        push(); translate(this.x, this.y);
        if (this.gravityWellTimer > 0) { noFill(); stroke(150, 0, 255, 100); ellipse(0, 0, 300 + sin(frameCount * 0.1) * 20); }
        if (this.kineticPlating) { noFill(); stroke(255, 200, 0); strokeWeight(4); rect(0, 0, this.r * 3, this.r * 3); }
        if (this.magnetTimer > 0) { noFill(); stroke(255, 255, 0, 150); ellipse(0, 0, this.r * 2.5 + sin(frameCount * 0.2) * 5); }
        if (this.wingmenTimer > 0) { fill(0, 255, 100, 150); triangle(-50, 20, -30, 20, -40, 0); triangle(50, 20, 30, 20, 40, 0); }
        drawingContext.shadowBlur = 15; drawingContext.shadowColor = this.shieldActive ? 'cyan' : 'magenta';
        if (this.shieldActive) { noFill(); stroke(0, 255, 255, 150); strokeWeight(3); ellipse(0, 0, this.r * 4); }
        fill(200, 50, 255); stroke(255); strokeWeight(2); triangle(-this.r, this.r, this.r, this.r, 0, -this.r);
        pop();
    }
    takeDamage() {
        if (this.invincibleTimer > 0 || this.shieldActive) return;
        this.lives--; this.invincibleTimer = 120; createExplosion(this.x, this.y, color(255, 0, 0), 40);
        if (this.lives <= 0) gameState = 'GAMEOVER'; else { this.x = width / 2; this.y = height - 100; }
    }
    shoot() { bullets.push(new Bullet(this.x, this.y - this.r)); }
    fireSubWeapon() {
        if (this.subWeaponLevel >= 1) { bullets.push(new Bullet(this.x - 10, this.y, false, color(255, 150, 0))); bullets.push(new Bullet(this.x + 10, this.y, false, color(255, 150, 0))); }
        if (this.subWeaponLevel >= 2) { bullets.push(new Missile(this.x - 25, this.y)); bullets.push(new Missile(this.x + 25, this.y)); }
    }
    fireWingmenWaves() { bullets.push(new Bullet(this.x - 40, this.y, false, color(0, 255, 100))); bullets.push(new Bullet(this.x + 40, this.y, false, color(0, 255, 100))); }
    collectItem(item) {
        switch(item.type) {
            case 'QUANTUM': this.quantumTimer = 600; break;
            case 'TESLA': this.teslaChainTimer = 600; break;
            case 'WINGMEN': this.wingmenTimer = 600; break;
            case 'GRAVITY': this.gravityWellTimer = 600; break;
            case 'CHRONO': chronoTimer = 180; break;
            case 'KINETIC': this.kineticPlating = true; break;
            case 'MAGNET': this.magnetTimer = 900; break;
            case 'SUPPLY': this.subWeaponLevel = min(this.subWeaponLevel + 1, 4); break;
        }
    }
    breakKineticPlating() {
        this.kineticPlating = false;
        createExplosion(this.x, this.y, color(255, 200, 0), 40);
        for (let i = enemies.length - 1; i >= 0; i--) {
            if (enemies[i].takeDamage(150)) { // Large blast damage
                coins.push(new ExpGem(enemies[i].x, enemies[i].y));
                enemies.splice(i, 1);
                score += 5;
            } else {
                createExplosion(enemies[i].x, enemies[i].y, color(255, 200, 0), 10);
            }
        }
    }
    hits(obj) { let d = dist(this.x, this.y, obj.x, obj.y); let checkR = this.shieldActive ? this.r * 2 : this.r; return d < checkR + (obj.r || 15); }
}

class Item {
    constructor(x, y, type) { this.x = x; this.y = y; this.type = type; this.r = 15; this.angle = 0; }
    update() { this.y += 2 * timeScale; this.angle += 0.05; }
    show() {
        push(); translate(this.x, this.y); rotate(this.angle); drawingContext.shadowBlur = 10;
        switch(this.type) {
            case 'QUANTUM': fill(255, 0, 255); rect(-10,-10,20,20); break;
            case 'TESLA': fill(100, 200, 255); triangle(-10,10,10,10,0,-15); break;
            case 'WINGMEN': fill(0, 255, 100); ellipse(0,0,20,10); break;
            case 'GRAVITY': fill(150, 0, 255); ellipse(0,0,20); break;
            case 'CHRONO': fill(255); rect(-8,-8,16,16); break;
            case 'KINETIC': fill(255, 200, 0); beginShape(); for(let i=0;i<5;i++){let a=TWO_PI/5*i; vertex(12*cos(a), 12*sin(a));} endShape(CLOSE); break;
            case 'MAGNET': fill(255, 255, 0); stroke(255, 0, 0); ellipse(0,0,15,20); break;
            case 'SUPPLY': fill(100); stroke(255); rect(-12,-12,24,24); fill(255,0,0); rect(-5,-5,10,10); break;
        }
        pop();
    }
    offscreen() { return this.y > height + 50; }
}

class ExpGem {
    constructor(x, y) { this.x = x; this.y = y; this.r = 8; this.speed = 3; }
    update() { this.y += this.speed * timeScale; }
    show() {
        push(); translate(this.x, this.y); rotate(frameCount * 0.1); drawingContext.shadowBlur = 10; drawingContext.shadowColor = 'cyan';
        fill(0, 255, 255); stroke(255); beginShape(); vertex(0, -this.r); vertex(this.r, 0); vertex(0, this.r); vertex(-this.r, 0); endShape(CLOSE); pop();
    }
    offscreen() { return this.y > height + 50; }
}

class GoldCoin {
    constructor(x, y) { this.x = x; this.y = y; this.r = 8; this.speed = 3; }
    update() { this.y += this.speed * timeScale; }
    show() {
        push(); translate(this.x, this.y); rotate(frameCount * 0.1); drawingContext.shadowBlur = 10; drawingContext.shadowColor = 'yellow';
        fill(255, 215, 0); stroke(255); ellipse(0, 0, this.r * 2); pop();
    }
    offscreen() { return this.y > height + 50; }
}

class Bullet {
    constructor(x, y, isMega = false, col = color(255, 255, 0)) { this.x = x; this.y = y; this.r = isMega ? 8 : 4; this.speed = isMega ? 15 : 10; this.color = col; this.refracted = false; }
    update() { this.y -= this.speed; }
    refract() {
        this.refracted = true; this.color = color(255, 0, 255); let nearest = null; let minDist = Infinity;
        for (let e of enemies) { let d = dist(this.x, this.y, e.x, e.y); if (d < minDist) { minDist = d; nearest = e; } }
        if (nearest) { let angle = atan2(nearest.y - this.y, nearest.x - this.x); this.update = function() { this.x += cos(angle) * 15; this.y += sin(angle) * 15; }; }
    }
    show() { push(); drawingContext.shadowBlur = 10; drawingContext.shadowColor = this.color; fill(this.color); noStroke(); ellipse(this.x, this.y, this.r * 2); pop(); }
    offscreen() { return this.y < -50 || this.x < 0 || this.x > width; }
}

class Missile extends Bullet {
    constructor(x, y) { super(x, y, false, color(255, 100, 0)); this.target = null; }
    update() {
        if (!this.target || enemies.indexOf(this.target) === -1) {
            let minDist = 300; // Tracking range limit
            this.target = null;
            for (let e of enemies) {
                let d = dist(this.x, this.y, e.x, e.y);
                if (d < minDist) {
                    minDist = d;
                    this.target = e;
                }
            }
        }
        if (this.target) {
            let angle = atan2(this.target.y - this.y, this.target.x - this.x);
            this.x += cos(angle) * 8;
            this.y += sin(angle) * 8;
        } else {
            this.y -= 8; // Fly straight if no target in range
        }
        if (frameCount % 2 === 0) createExplosion(this.x, this.y, color(255, 150, 0, 100), 1);
    }
}

class Enemy {
    constructor(type) {
        this.r = 20;
        this.type = type || floor(random(1, 3));
        this.maxHp = 50 + (level - 1) * 30; // Base 50, increases by 30 per level
        this.hp = this.maxHp;
        this.reset();
    }
    reset() {
        this.x = random(this.r, width - this.r);
        this.y = random(-600, -50);
        this.speed = random(2, 4) + level * 0.5;
        this.angle = random(TWO_PI);
        this.waveAmp = random(2, 6);
        this.waveFreq = random(0.02, 0.05);
    }
    update() {
        this.y += this.speed * timeScale;
        if (this.type === 2) {
            this.x += sin(this.angle) * this.waveAmp * timeScale;
            this.angle += this.waveFreq * timeScale;
        }
        if (this.y > height + this.r) {
            this.reset();
            this.hp = this.maxHp; // Refill HP when resetting
        }
        if (frameCount % floor(60 / timeScale) === 0) enemyBullets.push(new EnemyBullet(this.x, this.y, 5));
    }
    show() {
        push();
        translate(this.x, this.y);
        drawingContext.shadowBlur = 10;
        drawingContext.shadowColor = 'red';
        fill(255, 50, 50);
        stroke(255);
        if (this.type === 1) {
            beginShape();
            for (let i = 0; i < 6; i++) {
                let a = TWO_PI / 6 * i;
                vertex(this.r * cos(a), this.r * sin(a));
            }
            endShape(CLOSE);
        } else {
            rectMode(CENTER);
            rect(0, 0, this.r * 1.5, this.r * 1.5);
            fill(255);
            ellipse(0, 0, this.r);
        }
        pop();
        this.showHealth();
    }
    showHealth() {
        push();
        translate(this.x, this.y - this.r - 10);
        noStroke();
        fill(50);
        rectMode(CENTER);
        rect(0, 0, 40, 5);
        fill(255, 0, 0);
        rectMode(CORNER);
        rect(-20, -2.5, map(this.hp, 0, this.maxHp, 0, 40), 5);
        pop();
    }
    takeDamage(amount) {
        this.hp -= amount;
        return this.hp <= 0;
    }
    offscreen() { return false; }
    hits(bullet) { return dist(this.x, this.y, bullet.x, bullet.y) < this.r + bullet.r; }
}

class EnemyBullet {
    constructor(x, y, speed) { this.x = x; this.y = y; this.r = 5; this.speed = speed; }
    update() { this.y += this.speed * timeScale; }
    show() { fill(255, 100, 0); noStroke(); ellipse(this.x, this.y, this.r * 2); }
    offscreen() { return this.y > height + 50; }
}

class Boss {
    constructor(isBig = false) {
        this.isBig = isBig;
        this.x = width / 2;
        this.y = 150;
        this.r = isBig ? 150 : 80;
        // Scaling: Base * (1.5 ^ occurrences)
        let multiplier = pow(1.5, floor(level / 3));
        this.maxHp = (isBig ? 10000 : 2000) * multiplier;
        this.hp = this.maxHp;
        this.speed = (isBig ? 2 : 4) + (level * 0.1);
        this.dir = 1;
    }
    update() {
        this.x += this.speed * this.dir * timeScale;
        if (this.x < this.r || this.x > width - this.r) this.dir *= -1;
        
        let shootRate = this.isBig ? 15 : 30;
        if (frameCount % floor(shootRate / timeScale) === 0) {
            if (this.isBig) {
                // Big Boss fire pattern: 5 bullets spread
                for (let i = -2; i <= 2; i++) {
                    enemyBullets.push(new EnemyBullet(this.x + i * 40, this.y + 60, 7));
                }
            } else {
                for (let i = -1; i <= 1; i++) {
                    enemyBullets.push(new EnemyBullet(this.x + i * 30, this.y + 40, 6));
                }
            }
        }
    }
    show() {
        push();
        translate(this.x, this.y);
        drawingContext.shadowBlur = this.isBig ? 50 : 30;
        drawingContext.shadowColor = this.isBig ? 'red' : 'orange';
        fill(this.isBig ? 50 : 100, 0, 200);
        stroke(255);
        if (this.isBig) {
            // Big Boss look: Spiky circle
            beginShape();
            for (let i = 0; i < 12; i++) {
                let r1 = this.r;
                let r2 = this.r * 1.2;
                let a = TWO_PI / 12 * i;
                vertex(r1 * cos(a), r1 * sin(a));
                vertex(r2 * cos(a + TWO_PI/24), r2 * sin(a + TWO_PI/24));
            }
            endShape(CLOSE);
        } else {
            ellipse(0, 0, this.r * 2);
        }
        pop();
    }
    hits(bullet) { return dist(this.x, this.y, bullet.x, bullet.y) < this.r + bullet.r; }
}

class Particle {
    constructor(x, y, col) { this.x = x; this.y = y; this.vx = random(-3, 3); this.vy = random(-3, 3); this.alpha = 255; this.col = col; }
    update() { this.x += this.vx * timeScale; this.y += this.vy * timeScale; this.alpha -= 5; }
    show() { noStroke(); fill(red(this.col), green(this.col), blue(this.col), this.alpha); ellipse(this.x, this.y, 4); }
    finished() { return this.alpha < 0; }
}

function createExplosion(x, y, col, count = 20) { for (let i = 0; i < count; i++) particles.push(new Particle(x, y, col)); }

function drawUI() {
    textAlign(LEFT, TOP); fill(255); textSize(20); 
    text(`Score: ${score}`, 20, 20); 
    text(`Player LV: ${player.xpLevel}`, 20, 50); 
    fill(255, 215, 0); text(`Gold: ${gold}`, 20, 80);
    fill(255, 0, 0); text("LIVES: ", 20, 110); for (let i = 0; i < player.lives; i++) text("❤", 80 + i * 25, 110);
    fill(255); text("XP", 20, 140); noFill(); stroke(200); rect(80, 145, 140, 10); fill(0, 200, 255); noStroke(); rect(80, 145, map(player.xp, 0, player.xpToNext, 0, 140), 10);
    noFill(); stroke(0, 255, 255); rect(20, 170, 200, 20); fill(0, 255, 255, 150); noStroke(); rect(20, 170, map(energy, 0, MAX_ENERGY, 0, 200), 20);
    if (player.shieldCooldownTimer > 0) {
        fill(255, 50, 50); text(`SHIELD CD: ${(player.shieldCooldownTimer / 60).toFixed(1)}s`, 20, 200);
        noFill(); stroke(255, 50, 50); rect(20, 230, 200, 10); fill(255, 50, 50, 150); noStroke(); rect(20, 230, map(player.shieldCooldownTimer, 0, player.SHIELD_COOLDOWN, 0, 200), 10);
    } else if (player.shieldActive) {
        fill(0, 255, 255); text("SHIELD ACTIVE", 20, 200);
        noFill(); stroke(0, 255, 255); rect(20, 230, 200, 10); fill(0, 255, 255, 150); noStroke(); rect(20, 230, map(player.MAX_SHIELD_DURATION - player.shieldActiveTimer, 0, player.MAX_SHIELD_DURATION, 0, 200), 10);
    } else { fill(0, 255, 100); text("SHIELD READY (SHIFT)", 20, 200); }
    if (player.magnetTimer > 0) { fill(255, 255, 0); text("MAGNET ON", 20, 250); }
    fill(255, 215, 0); textAlign(RIGHT, BOTTOM); text("SHOP [TAB]", width - 20, height - 20);
}

function drawStartScreen() {
    textAlign(CENTER, CENTER);
    
    // Dynamic Title
    let glow = sin(frameCount * 0.05) * 20 + 30;
    drawingContext.shadowBlur = glow;
    drawingContext.shadowColor = 'cyan';
    fill(0, 255, 255);
    textSize(80);
    textStyle(BOLD);
    text("COSMIC", width / 2, height / 2 - 120);
    text("GUARDIAN", width / 2, height / 2 - 40);
    
    // Reset shadow
    drawingContext.shadowBlur = 0;
    textStyle(NORMAL);
    
    // Instructions Box
    fill(20, 20, 60, 180);
    stroke(0, 255, 255);
    strokeWeight(2);
    rect(width / 2 - 250, height / 2 + 30, 500, 180, 20);
    
    noStroke();
    fill(255);
    textSize(22);
    text("CONTROLS", width / 2, height / 2 + 65);
    textSize(16);
    fill(0, 255, 255);
    text("ARROWS: Move  |  SPACE: Fire / Mega Beam", width / 2, height / 2 + 100);
    text("SHIFT: Active Shield  |  [1-3]: Select Skills", width / 2, height / 2 + 125);
    
    // Blink Press Start
    if (frameCount % 60 < 40) {
        fill(255, 255, 0);
        textSize(24);
        text("Press SPACE to Start Mission", width / 2, height / 2 + 175);
    }
}

function drawGameOver() {
    background(0, 150);
    textAlign(CENTER, CENTER);
    
    drawingContext.shadowBlur = 40;
    drawingContext.shadowColor = 'red';
    fill(255, 0, 50);
    textSize(90);
    textStyle(BOLD);
    text("MISSION FAILED", width / 2, height / 2 - 100);
    
    drawingContext.shadowBlur = 0;
    fill(255);
    textStyle(NORMAL);
    textSize(32);
    text("FINAL ANALYSIS", width / 2, height / 2);
    
    fill(0, 255, 255);
    textSize(24);
    text(`SCORE: ${score}`, width / 2, height / 2 + 50);
    text(`LEVEL REACHED: ${level}`, width / 2, height / 2 + 85);
    
    if (frameCount % 60 < 40) {
        fill(255, 255, 0);
        textSize(22);
        text("Press R to Reboot System", width / 2, height / 2 + 160);
    }
}

function drawWinScreen() { 
    // Fallback in case state is still used
    drawGameOver(); 
}

function drawLevelUp() {
    textAlign(CENTER, CENTER);
    fill(255, 255, 0);
    textSize(48);
    text(`LEVEL ${level} START`, width / 2, height / 2);
    if (frameCount % 120 === 0) {
        if (level % 10 === 0) {
            isBigBossNext = true;
            gameState = 'BOSS';
        } else if (level % 3 === 0) {
            isBigBossNext = false;
            gameState = 'BOSS';
        } else {
            gameState = 'PLAYING';
        }
    }
}

function checkProgression() {
    if (score >= level * 500) {
        level++;
        gameState = 'LEVEL_UP';
    }
}
function keyPressed() {
    if (keyCode === TAB) {
        if (gameState === 'PLAYING' || gameState === 'BOSS') {
            previousState = gameState;
            gameState = 'SHOP';
        } else if (gameState === 'SHOP') {
            gameState = previousState;
        }
        return false; // Prevent tab focus change
    }
    
    if (gameState === 'START' && key === ' ') gameState = 'PLAYING';
    else if ((gameState === 'GAMEOVER' || gameState === 'WIN') && (key === 'r' || key === 'R')) resetGame();
    else if (gameState === 'SKILL_SELECT') {
        if (key === '1') player.applySkill(skillOptions[0].id);
        else if (key === '2') player.applySkill(skillOptions[1].id);
        else if (key === '3') player.applySkill(skillOptions[2].id);
    } else if (gameState === 'SHOP') {
        let idx = parseInt(key) - 5;
        if (idx >= 0 && idx < shopItems.length) {
            let item = shopItems[idx];
            if (gold >= item.price) {
                gold -= item.price;
                player.applySkill(item.id, false);
            }
        }
    }
}

function resetGame() { score = 0; level = 1; energy = 0; gold = 0; enemies = []; bullets = []; enemyBullets = []; items = []; coins = []; boss = null; isBigBossNext = false; gameState = 'START'; previousState = 'PLAYING'; player = new Player(); chronoTimer = 0; }
function drawBossHealth() { if (boss) { fill(255, 0, 0); rect(width / 2 - 200, 20, 400, 20); fill(0, 255, 0); rect(width / 2 - 200, 20, map(boss.hp, 0, boss.maxHp, 0, 400), 20); } }
function windowResized() { resizeCanvas(windowWidth, windowHeight); }
