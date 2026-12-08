<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Match3 Diamond Game</title>
    <style>
        body {
            background-color: #202020;
            display: flex;
            justify-content: center;
            align-items: center;
            min-height: 100vh;
            margin: 0;
            font-family: Verdana, sans-serif;
        }
        canvas {
            max-width: 100%;
            height: auto;
            box-shadow: 0 4px 15px rgba(0, 0, 0, 0.5);
            touch-action: none;
        }
    </style>
</head>
<body>

<canvas id="viewport" width="640" height="480"></canvas>

<script>
window.onload = function() {
    var canvas = document.getElementById("viewport");
    var context = canvas.getContext("2d");
    
    var lastframe = 0;
    var fpstime = 0;
    var framecount = 0;
    var fps = 0;
    var drag = false;
    
    var level = {
        x: 250,
        y: 113,
        columns: 8,
        rows: 8,
        tilewidth: 40,
        tileheight: 40,
        tiles: new Array(),
        selectedtile: { selected: false, column: 0, row: 0 }
    };
    
    var tilecolors = new Array(
        new Array(255, 128, 128),
        new Array(128, 255, 128),
        new Array(128, 128, 255),
        new Array(255, 255, 128),
        new Array(255, 128, 255),
        new Array(128, 255, 255),
        new Array(255, 255, 255)
    );
    
    var clusters = new Array();
    var moves = new Array();
    var currentmove = { column1: 0, row1: 0, column2: 0, row2: 0 };
    
    var gamestates = { init: 0, ready: 1, resolve: 2 };
    var gamestate = gamestates.init;
    
    var score = 0;
    var currentLevel = 1;
    var maxLevel = 5;
    var targetScorePerLevel = 1000;
    var levelTargetScore = 1000;
    var timeLeft = 60;
    var movesLeft = 20;
    
    var animationstate = 0;
    var animationtime = 0;
    var animationtimetotal = 0.3;
    
    var showmoves = false;
    var aibot = false;
    var gameover = false;
    
    var buttons = new Array(
        { x: 30, y: 240, width: 150, height: 50, text: "New Game" },
        { x: 30, y: 300, width: 150, height: 50, text: "Show Moves" }
    );
    
    function acakLangkah() {
        return Math.floor(Math.random() * 16) + 15;
    }

    function selesaikanLevel() {
        if (score >= levelTargetScore && currentLevel < maxLevel && timeLeft > 0 && movesLeft > 0) {
            currentLevel++;
            levelTargetScore = score + (currentLevel * targetScorePerLevel);
            timeLeft = 60;
            movesLeft = acakLangkah();
            createLevel();
            findMoves();
            findClusters();
        } else {
            gameover = true;
        }
    }

    function init() {
        canvas.addEventListener("mousemove", onMouseMove);
        canvas.addEventListener("mousedown", onMouseDown);
        canvas.addEventListener("mouseup", onMouseUp);
        canvas.addEventListener("mouseout", onMouseOut);
        
        canvas.addEventListener("touchstart", function(e) {
            e.preventDefault();
            var touch = e.touches.item(0);
            onMouseDown({ clientX: touch.clientX, clientY: touch.clientY });
        }, { passive: false });
        canvas.addEventListener("touchmove", function(e) {
            e.preventDefault();
            var touch = e.touches.item(0);
            onMouseMove({ clientX: touch.clientX, clientY: touch.clientY });
        }, { passive: false });
        canvas.addEventListener("touchend", function(e) {
            e.preventDefault();
            onMouseUp(e);
        }, { passive: false });
        
        for (var i = 0; i < level.columns; i++) {
            level.tiles.push(new Array());
            for (var j = 0; j < level.rows; j++) {
                level.tiles.at(i).push({ type: 0, shift: 0 });
            }
        }
        
        newGame();
        main(0);
    }
    
    function main(tframe) {
        window.requestAnimationFrame(main);
        update(tframe);
        render();
    }
    
    function update(tframe) {
        var dt = (tframe - lastframe) / 1000;
        lastframe = tframe;
        updateFps(dt);
        
        if (gamestate == gamestates.ready) {
            if (!gameover) {
                timeLeft -= dt;
                if (timeLeft <= 0) {
                    timeLeft = 0;
                    selesaikanLevel();
                } else if (movesLeft <= 0) {
                    selesaikanLevel();
                } else if (score >= levelTargetScore) {
                    selesaikanLevel();
                } else if (moves.length <= 0) {
                    selesaikanLevel();
                }
            }

            if (aibot && !gameover) {
                animationtime += dt;
                if (animationtime > animationtimetotal) {
                    findMoves();
                    if (moves.length > 0) {
                        var move = moves.at(Math.floor(Math.random() * moves.length));
                        mouseSwap(move.column1, move.row1, move.column2, move.row2);
                    }
                    animationtime = 0;
                }
            }
        } else if (gamestate == gamestates.resolve) {
            animationtime += dt;
            
            if (animationstate == 0) {
                if (animationtime > animationtimetotal) {
                    findClusters();
                    if (clusters.length > 0) {
                        for (var i = 0; i < clusters.length; i++) {
                            score += 100 * (clusters.at(i).length - 2);
                        }
                        removeClusters();
                        animationstate = 1;
                    } else {
                        gamestate = gamestates.ready;
                    }
                    animationtime = 0;
                }
            } else if (animationstate == 1) {
                if (animationtime > animationtimetotal) {
                    shiftTiles();
                    animationstate = 0;
                    animationtime = 0;
                    findClusters();
                    if (clusters.length <= 0) {
                        gamestate = gamestates.ready;
                    }
                }
            } else if (animationstate == 2) {
                if (animationtime > animationtimetotal) {
                    swap(currentmove.column1, currentmove.row1, currentmove.column2, currentmove.row2);
                    findClusters();
                    if (clusters.length > 0) {
                        movesLeft--;
                        animationstate = 0;
                        animationtime = 0;
                        gamestate = gamestates.resolve;
                    } else {
                        animationstate = 3;
                        animationtime = 0;
                    }
                    findMoves();
                    findClusters();
                }
            } else if (animationstate == 3) {
                if (animationtime > animationtimetotal) {
                    swap(currentmove.column1, currentmove.row1, currentmove.column2, currentmove.row2);
                    gamestate = gamestates.ready;
                }
            }
            
            findMoves();
            findClusters();
        }
    }
    
    function updateFps(dt) {
        if (fpstime > 0.25) {
            fps = Math.round(framecount / fpstime);
            fpstime = 0;
            framecount = 0;
        }
        fpstime += dt;
        framecount++;
    }
    
    function drawCenterText(text, x, y, width) {
        var textdim = context.measureText(text);
        context.fillText(text, x + (width - textdim.width) / 2, y);
    }
    
    function render() {
        drawFrame();
        drawButtons();
        
        context.fillStyle = "#000000";
        context.font = "16px Verdana";
        drawCenterText("Level: " + currentLevel + " / " + maxLevel, 30, level.y + 15, 150);
        drawCenterText("Waktu: " + Math.ceil(timeLeft) + " dtk", 30, level.y + 40, 150);
        drawCenterText("Langkah: " + movesLeft, 30, level.y + 65, 150);
        
        context.font = "16px Verdana";
        drawCenterText("Skor: " + score, 30, level.y + 95, 150);
        context.font = "12px Verdana";
        drawCenterText("Target: " + levelTargetScore, 30, level.y + 115, 150);
        
        var levelwidth = level.columns * level.tilewidth;
        var levelheight = level.rows * level.tileheight;
        context.fillStyle = "#000000";
        context.fillRect(level.x, level.y, levelwidth, levelheight);
        
        renderTiles();
        renderClusters();
        
        if (showmoves && clusters.length <= 0 && gamestate == gamestates.ready) {
            renderMoves();
        }
        
        if (gameover) {
            context.fillStyle = "rgba(0, 0, 0, 0.85)";
            context.fillRect(level.x, level.y, levelwidth, levelheight);
            
            context.fillStyle = "#ffffff";
            context.font = "22px Verdana";
            if (currentLevel >= maxLevel && score >= levelTargetScore) {
                drawCenterText("Selamat, Tamat!", level.x, level.y + levelheight / 2 - 10, levelwidth);
            } else {
                drawCenterText("Game Over!", level.x, level.y + levelheight / 2 - 10, levelwidth);
            }
            context.font = "16px Verdana";
            drawCenterText("Skor Akhir: " + score, level.x, level.y + levelheight / 2 + 20, levelwidth);
        }
    }
    
    function drawFrame() {
        context.fillStyle = "#d0d0d0";
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.fillStyle = "#e8eaec";
        context.fillRect(1, 1, canvas.width - 2, canvas.height - 2);
        
        context.fillStyle = "#303030";
        context.fillRect(0, 0, canvas.width, 65);
        
        context.fillStyle = "#ffffff";
