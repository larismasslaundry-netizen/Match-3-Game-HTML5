// ------------------------------------------------------------------------
// How To Make A Match-3 Game With HTML5 Canvas (Modified)
// Original Copyright (c) 2015 Rembound.com
// ------------------------------------------------------------------------

window.onload = function() {
    // Get the canvas and context
    var canvas = document.getElementById("viewport");
    var context = canvas.getContext("2d");
    
    // Timing and frames per second
    var lastframe = 0;
    var fpstime = 0;
    var framecount = 0;
    var fps = 0;
    
    // Mouse dragging
    var drag = false;
    
    // Level object
    var level = {
        x: 250,         // X position
        y: 113,         // Y position
        columns: 8,     // Number of tile columns
        rows: 8,        // Number of tile rows
        tilewidth: 40,  // Visual width of a tile
        tileheight: 40, // Visual height of a tile
        tiles: [],      // The two-dimensional tile array
        selectedtile: { selected: false, column: 0, row: 0 }
    };
    
    // All of the different tile colors in RGB
            // All of the different tile colors in RGB
    var tilecolors = new Array(
        new Array(255, 128, 128),
        new Array(128, 255, 128),
        new Array(128, 128, 255),
        new Array(255, 255, 128),
        new Array(255, 128, 255),
        new Array(128, 255, 255),
        new Array(255, 255, 255)
    );



    
    // Clusters and moves that were found
    var clusters = [];  // { column, row, length, horizontal }
    var moves = [];     // { column1, row1, column2, row2 }

    // Current move
    var currentmove = { column1: 0, row1: 0, column2: 0, row2: 0 };
    
    // Game states
    var gamestates = { init: 0, ready: 1, resolve: 2 };
    var gamestate = gamestates.init;
    
    // Score & Sistem Level (TAMBAHAN)
    var score = 0;
    var currentLevel = 1;
    var maxLevel = 5;
    var targetScorePerLevel = 1000; // Skor tambahan yang dibutuhkan untuk naik level
    var levelTargetScore = 1000;
    var timeLeft = 60;
    var movesLeft = 20;
    var skorTerkirim = false;
    
    // Animation variables
    var animationstate = 0;
    var animationtime = 0;
    var animationtimetotal = 0.3;
    
    // Show available moves
    var showmoves = false;
    
    // The AI bot
    var aibot = false;
    
    // Game Over
    var gameover = false;
    
    // Gui buttons
    var buttons = [ { x: 30, y: 240, width: 150, height: 50, text: "New Game"},
                    { x: 30, y: 300, width: 150, height: 50, text: "Show Moves"}];
    
    // Fungsi Acak Langkah (15 - 30 langkah)
    function acakLangkah() {
        return Math.floor(Math.random() * 16) + 15;
    }

    // Fungsi Pengecekan Naik Level / Game Over
    function selesaikanLevel() {
        if (score >= levelTargetScore && currentLevel < maxLevel && timeLeft > 0 && movesLeft > 0) {
            // Berhasil mencapai target skor -> Naik Level
            currentLevel++;
            levelTargetScore = score + (currentLevel * targetScorePerLevel);
            timeLeft = 60;
            movesLeft = acakLangkah();
            createLevel();
            findMoves();
            findClusters();
        } else {
            // Waktu habis, langkah habis, papan buntu, atau tamat maxLevel -> Game Over
            gameover = true;
        }
    }

    // Initialize the game
    function init() {
        // Add mouse events
        canvas.addEventListener("mousemove", onMouseMove);
        canvas.addEventListener("mousedown", onMouseDown);
        canvas.addEventListener("mouseup", onMouseUp);
        canvas.addEventListener("mouseout", onMouseOut);
        
        // Initialize the two-dimensional tile array
        for (var i=0; i<level.columns; i++) {
            level.tiles[i] = [];
            for (var j=0; j<level.rows; j++) {
                level.tiles[i][j] = { type: 0, shift:0 };
            }
        }
        
        // New game
        newGame();
        
        // Enter main loop
        main(0);
    }
    
    // Main loop
    function main(tframe) {
        window.requestAnimationFrame(main);
        update(tframe);
        render();
    }
    
    // Update the game state
    function update(tframe) {
        var dt = (tframe - lastframe) / 1000;
        lastframe = tframe;
        
        // Update the fps counter
        updateFps(dt);
        
        if (gamestate == gamestates.ready) {
            // Game is ready for player input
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
                    // Tidak ada langkah tersisa di papan
                    selesaikanLevel();
                }
            }

            // Let the AI bot make a move, if enabled
            if (aibot && !gameover) {
                animationtime += dt;
                if (animationtime > animationtimetotal) {
                    findMoves();
                    if (moves.length > 0) {
                        var move = moves[Math.floor(Math.random() * moves.length)];
                        mouseSwap(move.column1, move.row1, move.column2, move.row2);
                    }
                    animationtime = 0;
                }
            }
        } else if (gamestate == gamestates.resolve) {
            // Game is busy resolving and animating clusters
            animationtime += dt;
            
            if (animationstate == 0) {
                // Clusters need to be found and removed
                if (animationtime > animationtimetotal) {
                    findClusters();
                    
                    if (clusters.length > 0) {
                        for (var i=0; i<clusters.length; i++) {
                            score += 100 * (clusters[i].length - 2);
                        }
                        removeClusters();
                        animationstate = 1;
                    } else {
                        gamestate = gamestates.ready;
                    }
                    animationtime = 0;
                }
            } else if (animationstate == 1) {
                // Tiles need to be shifted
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
                // Swapping tiles animation
                if (animationtime > animationtimetotal) {
                    swap(currentmove.column1, currentmove.row1, currentmove.column2, currentmove.row2);
                    
                    findClusters();
                    if (clusters.length > 0) {
                        // Gerakan sah -> kurangi 1 langkah
                        movesLeft--;
                        animationstate = 0;
                        animationtime = 0;
                        gamestate = gamestates.resolve;
                    } else {
                        // Gerakan tidak sah -> kembalikan posisi ubin
                        animationstate = 3;
                        animationtime = 0;
                    }
                    
                    moves = [];findMoves();
                    clusters = [];findClusters();
                }
                clusters = [];
            } else if (animationstate == 3) {
                // Rewind swapping animation
                if (animationtime > animationtimetotal) {
                    swap(currentmove.column1, currentmove.row1, currentmove.column2, currentmove.row2);
                    gamestate = gamestates.ready;
                }
            }
            
            // Update moves and clusters
            findMoves();
            findClusters();
        }
    }
    
    // Update Fps
    function updateFps(dt) {
        if (fpstime > 0.25) {
            fps = Math.round(framecount / fpstime);
            fpstime = 0;
            framecount = 0;
        }
        fpstime += dt;
        framecount++;
    }
    
    // Draw text that is centered
    function drawCenterText(text, x, y, width) {
        var textdim = context.measureText(text);
        context.fillText(text, x + (width-textdim.width)/2, y);
    }
    
    // Render the game (SUDAH DIPERBAIKI)
    function render() {
        // Draw the frame
        drawFrame();
        
        // Draw buttons
        drawButtons();
        
        // Draw score, level, time, and moves
        context.fillStyle = "#000000";
        context.font = "16px Verdana";
        drawCenterText("Level: " + currentLevel + " / " + maxLevel, 30, level.y + 15, 150);
        drawCenterText("Waktu: " + Math.ceil(timeLeft) + " dtk", 30, level.y + 40, 150);
        drawCenterText("Langkah: " + movesLeft, 30, level.y + 65, 150);
        
        context.font = "16px Verdana";
        drawCenterText("Skor: " + score, 30, level.y + 95, 150);
        context.font = "12px Verdana";
        drawCenterText("Target: " + levelTargetScore, 30, level.y + 115, 150);
        
        // Draw level background (Kotak hitam papan permainan)
        var levelwidth = level.columns * level.tilewidth;
        var levelheight = level.rows * level.tileheight;
        context.fillStyle = "#000000";
        context.fillRect(level.x, level.y, levelwidth, levelheight);
        
        // Render tiles (Permata/Diamond)
            // Render tiles
    function renderTiles() {
        for (var i=0; i<level.columns; i++) {
            for (var j=0; j<level.rows; j++) {
                var shift = level.tiles[i][j].shift;
                var coord = getTileCoordinate(i, j, 0, (animationtime / animationtimetotal) * shift);
                
                if (level.tiles[i][j].type >= 0) {
                    var col = tilecolors[level.tiles[i][j].type];
                    drawTile(coord.tilex, coord.tiley, col[0], col[1], col[2]);
                }
                
                // Draw the selected tile
                if (level.selectedtile.selected) {
                    if (level.selectedtile.column == i && level.selectedtile.row == j) {
                        drawTile(coord.tilex, coord.tiley, 255, 0, 0);
                    }
                }
            }
        }
        
        // Render the swap animation
        if (gamestate == gamestates.resolve && (animationstate == 2 || animationstate == 3)) {
            var shiftx = currentmove.column2 - currentmove.column1;
            var shifty = currentmove.row2 - currentmove.row1;

            var coord1 = getTileCoordinate(currentmove.column1, currentmove.row1, 0, 0);
            var coord1shift = getTileCoordinate(currentmove.column1, currentmove.row1, (animationtime / animationtimetotal) * shiftx, (animationtime / animationtimetotal) * shifty);
            var col1 = tilecolors[level.tiles[currentmove.column1][currentmove.row1].type];
            
            var coord2 = getTileCoordinate(currentmove.column2, currentmove.row2, 0, 0);
            var coord2shift = getTileCoordinate(currentmove.column2, currentmove.row2, (animationtime / animationtimetotal) * -shiftx, (animationtime / animationtimetotal) * -shifty);
            var col2 = tilecolors[level.tiles[currentmove.column2][currentmove.row2].type];
            
            drawTile(coord1.tilex, coord1.tiley, 0, 0, 0);
            drawTile(coord2.tilex, coord2.tiley, 0, 0, 0);
            
            if (animationstate == 2) {
                drawTile(coord1shift.tilex, coord1shift.tiley, col1[0], col1[1], col1[2]);
                drawTile(coord2shift.tilex, coord2shift.tiley, col2[0], col2[1], col2[2]);
            } else {
                drawTile(coord2shift.tilex, coord2shift.tiley, col2[0], col2[1], col2[2]);
                drawTile(coord1shift.tilex, coord1shift.tiley, col1[0], col1[1], col1[2]);
            }
        }
    }


        
        // Render clusters
        renderClusters();
        
        // Render moves, when there are no clusters
        if (showmoves && clusters.length <= 0 && gamestate == gamestates.ready) {
            renderMoves();
        }
