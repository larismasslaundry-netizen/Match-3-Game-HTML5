<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Match3 Diamond Game</title>
    <style>
        body { background-color: #202020; display: flex; justify-content: center; align-items: center; min-height: 100vh; margin: 0; font-family: Verdana, sans-serif; }
        canvas { max-width: 100%; height: auto; box-shadow: 0 4px 15px rgba(0,0,0,0.5); touch-action: none; }
    </style>
</head>
<body>
<canvas id="viewport" width="640" height="480"></canvas>
<script>
window.onload = function() {
    var canvas = document.getElementById("viewport");
    var context = canvas.getContext("2d");
    var lastframe = 0, fpstime = 0, framecount = 0, fps = 0, drag = false;
    var level = { x: 250, y: 113, columns: 8, rows: 8, tilewidth: 40, tileheight: 40, tiles: new Array(), selectedtile: { selected: false, column: 0, row: 0 } };
    var tilecolors = new Array(new Array(255,128,128), new Array(128,255,128), new Array(128,128,255), new Array(255,255,128), new Array(255,128,255), new Array(128,255,255), new Array(255,255,255));
    var clusters = new Array(), moves = new Array();
    var currentmove = { column1: 0, row1: 0, column2: 0, row2: 0 };
    var gamestates = { init: 0, ready: 1, resolve: 2 };
    var gamestate = gamestates.init;
    var score = 0, currentLevel = 1, maxLevel = 5, targetScorePerLevel = 1000, levelTargetScore = 1000, timeLeft = 60, movesLeft = 20;
    var animationstate = 0, animationtime = 0, animationtimetotal = 0.3;
    var showmoves = false, aibot = false, gameover = false;
    var buttons = new Array({ x: 30, y: 240, width: 150, height: 50, text: "New Game" }, { x: 30, y: 300, width: 150, height: 50, text: "Show Moves" });

    function acakLangkah() { return Math.floor(Math.random() * 16) + 15; }
    function selesaikanLevel() {
        if (score >= levelTargetScore && currentLevel < maxLevel && timeLeft > 0 && movesLeft > 0) {
            currentLevel++; levelTargetScore = score + (currentLevel * targetScorePerLevel); timeLeft = 60; movesLeft = acakLangkah();
            createLevel(); findMoves(); findClusters();
        } else { gameover = true; }
    }

    function init() {
        canvas.addEventListener("mousemove", onMouseMove); canvas.addEventListener("mousedown", onMouseDown);
        canvas.addEventListener("mouseup", onMouseUp); canvas.addEventListener("mouseout", onMouseOut);
        canvas.addEventListener("touchstart", function(e) { e.preventDefault(); var t = e.touches.item(0); onMouseDown({ clientX: t.clientX, clientY: t.clientY }); }, { passive: false });
        canvas.addEventListener("touchmove", function(e) { e.preventDefault(); var t = e.touches.item(0); onMouseMove({ clientX: t.clientX, clientY: t.clientY }); }, { passive: false });
        canvas.addEventListener("touchend", function(e) { e.preventDefault(); onMouseUp(e); }, { passive: false });
        for (var i = 0; i < level.columns; i++) { level.tiles.push(new Array()); for (var j = 0; j < level.rows; j++) { level.tiles.at(i).push({ type: 0, shift: 0 }); } }
        newGame(); main(0);
    }

    function main(tframe) { window.requestAnimationFrame(main); update(tframe); render(); }

    function update(tframe) {
        var dt = (tframe - lastframe) / 1000; lastframe = tframe;
        if (fpstime > 0.25) { fps = Math.round(framecount / fpstime); fpstime = 0; framecount = 0; } fpstime += dt; framecount++;
        if (gamestate == gamestates.ready) {
            if (!gameover) {
                timeLeft -= dt;
                if (timeLeft <= 0) { timeLeft = 0; selesaikanLevel(); }
                else if (movesLeft <= 0 || score >= levelTargetScore || moves.length <= 0) { selesaikanLevel(); }
            }
        } else if (gamestate == gamestates.resolve) {
            animationtime += dt;
            if (animationstate == 0 && animationtime > animationtimetotal) {
                findClusters();
                if (clusters.length > 0) { for (var i = 0; i < clusters.length; i++) { score += 100 * (clusters.at(i).length - 2); } removeClusters(); animationstate = 1; }
                else { gamestate = gamestates.ready; }
                animationtime = 0;
            } else if (animationstate == 1 && animationtime > animationtimetotal) {
                shiftTiles(); animationstate = 0; animationtime = 0; findClusters();
                if (clusters.length <= 0) { gamestate = gamestates.ready; }
            } else if (animationstate == 2 && animationtime > animationtimetotal) {
                swap(currentmove.column1, currentmove.row1, currentmove.column2, currentmove.row2); findClusters();
                if (clusters.length > 0) { movesLeft--; animationstate = 0; animationtime = 0; gamestate = gamestates.resolve; }
                else { animationstate = 3; animationtime = 0; }
                findMoves(); findClusters();
            } else if (animationstate == 3 && animationtime > animationtimetotal) {
                swap(currentmove.column1, currentmove.row1, currentmove.column2, currentmove.row2); gamestate = gamestates.ready;
            }
            findMoves(); findClusters();
        }
    }

    function drawCenterText(text, x, y, width) { var td = context.measureText(text); context.fillText(text, x + (width - td.width) / 2, y); }

    function render() {
        context.fillStyle = "#d0d0d0"; context.fillRect(0, 0, canvas.width, canvas.height);
        context.fillStyle = "#e8eaec"; context.fillRect(1, 1, canvas.width - 2, canvas.height - 2);
        context.fillStyle = "#303030"; context.fillRect(0, 0, canvas.width, 65);
        context.fillStyle = "#ffffff"; context.font = "24px Verdana"; context.fillText("Match3 Diamond Game", 15, 35);
        context.fillStyle = "#cccccc"; context.font = "12px Verdana"; context.fillText("Fps: " + fps, 15, 55);

        for (var i = 0; i < buttons.length; i++) {
            var btn = buttons.at(i); context.fillStyle = "#000000"; context.fillRect(btn.x, btn.y, btn.width, btn.height);
            context.fillStyle = "#ffffff"; context.font = "18px Verdana"; drawCenterText(btn.text, btn.x, btn.y + 30, btn.width);
        }

        context.fillStyle = "#000000"; context.font = "16px Verdana";
        drawCenterText("Level: " + currentLevel + " / " + maxLevel, 30, level.y + 15, 150);
        drawCenterText("Waktu: " + Math.ceil(timeLeft) + " dtk", 30, level.y + 40, 150);
        drawCenterText("Langkah: " + movesLeft, 30, level.y + 65, 150);
        drawCenterText("Skor: " + score, 30, level.y + 95, 150);
        context.font = "12px Verdana"; drawCenterText("Target: " + levelTargetScore, 30, level.y + 115, 150);

        var lw = level.columns * level.tilewidth, lh = level.rows * level.tileheight;
        context.fillStyle = "#000000"; context.fillRect(level.x, level.y, lw, lh);

        renderTiles();
        for (var i = 0; i < clusters.length; i++) {
            var cl = clusters.at(i), c = getTileCoordinate(cl.column, cl.row, 0, 0);
            if (cl.horizontal) { context.fillStyle = "#00ff00"; context.fillRect(c.tilex + 20, c.tiley + 16, (cl.length - 1) * 40, 8); }
            else { context.fillStyle = "#0000ff"; context.fillRect(c.tilex + 16, c.tiley + 20, 8, (cl.length - 1) * 40); }
        }
        if (showmoves && clusters.length <= 0 && gamestate == gamestates.ready) {
            for (var i = 0; i < moves.length; i++) {
                var mv = moves.at(i), c1 = getTileCoordinate(mv.column1, mv.row1, 0, 0), c2 = getTileCoordinate(mv.column2, mv.row2, 0, 0);
                context.strokeStyle = "#ff0000"; context.beginPath(); context.moveTo(c1.tilex + 20, c1.tiley + 20); context.lineTo(c2.tilex + 20, c2.tiley + 20); context.stroke();
            }
        }
        if (gameover) {
            context.fillStyle = "rgba(0,0,0,0.85)"; context.fillRect(level.x, level.y, lw, lh);
            context.fillStyle = "#ffffff"; context.font = "22px Verdana";
            drawCenterText((currentLevel >= maxLevel && score >= levelTargetScore) ? "Selamat, Tamat!" : "Game Over!", level.x, level.y + lh / 2 - 10, lw);
            context.font = "16px Verdana"; drawCenterText("Skor Akhir: " + score, level.x, level.y + lh / 2 + 20, lw);
        }
    }

    function renderTiles() {
        for (var i = 0; i < level.columns; i++) {
            for (var j = 0; j < level.rows; j++) {
                var tile = level.tiles.at(i).at(j), coord = getTileCoordinate(i, j, 0, (animationtime / animationtimetotal) * tile.shift);
                if (tile.type >= 0) { var col = tilecolors.at(tile.type); drawTile(coord.tilex, coord.tiley, col.at(0), col.at(1), col.at(2)); }
                if (level.selectedtile.selected && level.selectedtile.column == i && level.selectedtile.row == j) { drawTile(coord.tilex, coord.tiley, 255, 0, 0); }
            }
        }
        if (gamestate == gamestates.resolve && (animationstate == 2 || animationstate == 3)) {
            var sx = currentmove.column2 - currentmove.column1, sy = currentmove.row2 - currentmove.row1;
            var c1 = getTileCoordinate(currentmove.column1, currentmove.row1, 0, 0), c1s = getTileCoordinate(currentmove.column1, currentmove.row1, (animationtime / animationtimetotal) * sx, (animationtime / animationtimetotal) * sy);
            var col1 = tilecolors.at(level.tiles.at(currentmove.column1).at(currentmove.row1).type);
            var c2 = getTileCoordinate(currentmove.column2, currentmove.row2, 0, 0), c2s = getTileCoordinate(currentmove.column2, currentmove.row2, (animationtime / animationtimetotal) * -sx, (animationtime / animationtimetotal) * -sy);
            var col2 = tilecolors.at(level.tiles.at(currentmove.column2).at(currentmove.row2).type);
            drawTile(c1.tilex, c1.tiley, 0, 0, 0); drawTile(c2.tilex, c2.tiley, 0, 0, 0);
            if (animationstate == 2) { drawTile(c1s.tilex, c1s.tiley, col1.at(0), col1.at(1), col1.at(2)); drawTile(c2s.tilex, c2s.tiley, col2.at(0), col2.at(1), col2.at(2)); }
            else { drawTile(c2s.tilex, c2s.tiley, col2.at(0), col2.at(1), col2.at(2)); drawTile(c1s.tilex, c1s.tiley, col1.at(0), col1.at(1), col1.at(2)); }
        }
    }

    function getTileCoordinate(col, row, coff, roff) { return { tilex: level.x + (col + coff) * 40, tiley: level.y + (row + roff) * 40 }; }

    function drawTile(x, y, r, g, b) {
        var cx = x + 20, cy = y + 20, w = 34, h = 34;
        context.beginPath(); context.moveTo(cx - w*0.28, cy - h*0.45); context.lineTo(cx + w*0.28, cy - h*0.45);
        context.lineTo(cx + w*0.5, cy - h*0.1); context.lineTo(cx, cy + h*0.48); context.lineTo(cx - w*0.5, cy - h*0.1);
        context.closePath(); context.fillStyle = "rgb(" + r + "," + g + "," + b + ")"; context.fill();
        context.beginPath(); context.moveTo(cx - w*0.22, cy - h*0.38); context.lineTo(cx + w*0.22, cy - h*0.38);
        context.lineTo(cx + w*0.35, cy - h*0.12); context.lineTo(cx - w*0.35, cy - h*0.12); context.closePath();
        context.fillStyle = "rgba(255,255,255,0.35)"; context.fill();
        context.strokeStyle = "rgba(255,255,255,0.6)"; context.lineWidth = 1.5; context.stroke();
    }

    function newGame() { score = 0; currentLevel = 1; levelTargetScore = targetScorePerLevel; timeLeft = 60; movesLeft = acakLangkah(); gamestate = gamestates.ready; gameover = false; createLevel(); findMoves(); findClusters(); }
    function createLevel() { var done = false; while (!done) { for (var i = 0; i < 8; i++) { for (var j = 0; j < 8; j++) { level.tiles.at(i).at(j).type = Math.floor(Math.random() * 7); } } resolveClusters(); findMoves(); if (moves.length > 0) done = true; } }
    function resolveClusters() { findClusters(); while (clusters.length > 0) { removeClusters(); shiftTiles(); findClusters(); } }

    function findClusters() {
        clusters = new Array();
        for (var j = 0; j < 8; j++) {
            var ml = 1;
            for (var i = 0; i < 8; i++) {
                var cc = (i == 7) || (level.tiles.at(i).at(j).type != level.tiles.at(i+1).at(j).type) || (level.tiles.at(i).at(j).type == -1);
                if (!cc) ml++; else { if (ml >= 3) clusters.push({ column: i+1-ml, row: j, length: ml, horizontal: true }); ml = 1; }
            }
        }
        for (var i = 0; i < 8; i++) {
            var ml = 1;
            for (var j = 0; j < 8; j++) {
                var cc = (j == 7) || (level.tiles.at(i).at(j).type != level.tiles.at(i).at(j+1).type) || (level.tiles.at(i).at(j).type == -1);
                if (!cc) ml++; else { if (ml >= 3) clusters.push({ column: i, row: j+1-ml, length: ml, horizontal: false }); ml = 1; }
            }
        }
    }

    function findMoves() {
        moves = new Array();
        for (var j = 0; j < 8; j++) { for (var i = 0; i < 7; i++) { swap(i,j,i+1,j); findClusters(); swap(i,j,i+1,j); if (clusters.length > 0) moves.push({ column1: i, row1: j, column2: i+1, row2: j }); } }
        for (var i = 0; i < 8; i++) { for (var j = 0; j < 7; j++) { swap(i,j,i,j+1); findClusters(); swap(i,j,i,j+1); if (clusters.length > 0) moves.push({ column1: i, row1: j, column2: i, row2: j+1 }); } }
        clusters = new Array();
    }

    function removeClusters() {
        for (var i = 0; i < clusters.length; i++) {
            var cl = clusters.at(i), co = 0, ro = 0;
            for (var j = 0; j < cl.length; j++) { level.tiles.at(cl.column + co).at(cl.row + ro).type = -1; if (cl.horizontal) co++; else ro++; }
        }
        for (var i = 0; i < 8; i++) {
            var sh = 0;
            for (var j = 7; j >= 0; j--) { if (level.tiles.at(i).at(j).type == -1) { sh++; level.tiles.at(i).at(j).shift = 0; } else { level.tiles.at(i).at(j).shift = sh; } }
        }
    }

    function shiftTiles() {
        for (var i = 0; i < 8; i++) {
            for (var j = 7; j >= 0; j--) {
                if (level.tiles.at(i).at(j).type == -1) level.tiles.at(i).at(j).type = Math.floor(Math.random() * 7);
                else if (level.tiles.at(i).at(j).shift > 0) swap(i, j, i, j + level.tiles.at(i).at(j).shift);
                level.tiles.at(i).at(j).shift = 0;
            }
        }
    }

    function getMouseTile(pos) { var tx = Math.floor((pos.x - 250) / 40), ty = Math.floor((pos.y - 113) / 40); return (tx >= 0 && tx < 8 && ty >= 0 && ty < 8) ? { valid: true, x: tx, y: ty } : { valid: false, x: 0, y: 0 }; }
    function canSwap(x1, y1, x2, y2) { return (Math.abs(x1 - x2) == 1 && y1 == y2) || (Math.abs(y1 - y2) == 1 && x1 == x2); }
    function swap(x1, y1, x2, y2) { var t = level.tiles.at(x1).at(y1).type; level.tiles.at(x1).at(y1).type = level.tiles.at(x2).at(y2).type; level.tiles.at(x2).at(y2).type = t; }
    function mouseSwap(c1, r1, c2, r2) { currentmove = { column1: c1, row1: r1, column2: c2, row2: r2 }; level.selectedtile.selected = false; animationstate = 2; animationtime = 0; gamestate = gamestates.resolve; }

    function onMouseMove(e) {
        var pos = getMousePos(canvas, e);
        if (drag && level.selectedtile.selected) { var mt = getMouseTile(pos); if (mt.valid && canSwap(mt.x, mt.y, level.selectedtile.column, level.selectedtile.row)) mouseSwap(mt.x, mt.y, level.selectedtile.column, level.selectedtile.row); }
    }
    function onMouseDown(e) {
        var pos = getMousePos(canvas, e);
        if (!drag) {
            var mt = getMouseTile(pos);
            if (mt.valid && !gameover) {
                var sw = false;
                if (level.selectedtile.selected) {
                    if (mt.x == level.selectedtile.column && mt.y == level.selectedtile.row) { level.selectedtile.selected = false; drag = true; return; }
                    else if (canSwap(mt.x, mt.y, level.selectedtile.column, level.selectedtile.row)) { mouseSwap(mt.x, mt.y, level.selectedtile.column, level.selectedtile.row); sw = true; }
                }
                if (!sw) { level.selectedtile.column = mt.x; level.selectedtile.row = mt.y; level.selectedtile.selected = true; }
            } else { level.selectedtile.selected = false; }
            drag = true;
        }
        for (var i = 0; i < buttons.length; i++) {
            var b = buttons.at(i);
            if (pos.x >= b.x && pos.x < b.x + b.width && pos.y >= b.y && pos.y < b.y + b.height) {
                if (i == 0) newGame(); else if (i == 1) { showmoves = !showmoves; b.text = (showmoves ? "Hide" : "Show") + " Moves"; }
            }
        }
    }
    function onMouseUp(e) { drag = false; }
    function onMouseOut(e) { drag = false; }
    function getMousePos(canvas, e) { var r = canvas.getBoundingClientRect(); return { x: Math.round((e.clientX - r.left) / (r.right - r.left) * 640), y: Math.round((e.clientY - r.top) / (r.bottom - r.top) * 480) }; }

    init();
};
</script>
</body>
</html>
