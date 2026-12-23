// The programs that come with Porta. Text after ; is shown next to each line
(function (root) {
root.PROGRAMS = [
{ id: 'sum', follow: 2, name: '27 + 37', about: 'The smallest useful program. Press Follow one to travel with the addition.', text: `
li r1, 27           ; put 27 in r1
li r2, 37           ; put 37 in r2
add r3, r1, r2      ; add them, keep the answer in r3
halt                ; stop`.slice(1) },
{ id: 'kilim', pace: 260, name: 'Kilim rug', about: 'Works out the colour of all 1,024 dots on the screen, one by one.', text: `
la r3, SCREEN       ; r3 points at the first dot
li r2, 0            ; r2 is the row
row: li r1, 0       ; r1 is the column
dot: li r4, 15      ; the pattern repeats every 16 dots
and r5, r1, r4
addi r5, r5, -8     ; how far from the middle, sideways
bneg r5, flipx
jump down
flipx: sub r5, r0, r5
down: and r6, r2, r4
addi r6, r6, -8     ; how far from the middle, up or down
bneg r6, flipy
jump colour
flipy: sub r6, r0, r6
colour: add r5, r5, r6  ; both distances together make a diamond
li r6, colours
add r5, r5, r6
load r5, r5         ; look the colour up
store r5, r3        ; draw the dot
addi r3, r3, 1      ; next dot
addi r1, r1, 1
li r4, 32
sub r4, r1, r4
bnz r4, dot         ; 32 dots in a row
addi r2, r2, 1
li r4, 32
sub r4, r2, r4
bnz r4, row         ; 32 rows
halt
colours: words 1 2 2 4 4 0 5 5 3 3 3 0 4 4 2 2 1`.slice(1) },
{ id: 'snake', name: 'Snake', keys: true, about: 'Press an arrow key to start. Every move is worked out by the gates you see.', text: `
const RED 2
const GREEN 5
const WALL 6
const BODY 0x900    ; where the snake's dots are remembered
const ATE 0xA00
start: la r3, SCREEN
copy r1, r3
la r2, 128
clear: store r0, r1 ; empty the screen, eight dots at a time
store r0, r1+1
store r0, r1+2
store r0, r1+3
store r0, r1+4
store r0, r1+5
store r0, r1+6
store r0, r1+7
addi r1, r1, 8
addi r2, r2, -1
bnz r2, clear
li r6, WALL         ; draw the four walls
li r2, 32
copy r1, r3         ; r1 goes along the first row
la r4, 992
add r5, r3, r4      ; r5 goes along the last row
top: store r6, r1
store r6, r5
addi r1, r1, 1
addi r5, r5, 1
addi r2, r2, -1
bnz r2, top
li r2, 32
copy r1, r3         ; now down both sides
li r4, 32
side: store r6, r1
store r6, r1+31
add r1, r1, r4
addi r2, r2, -1
bnz r2, side
la r1, 525          ; a snake of three dots, in the middle
li r4, 0            ; r4 is the place of the head
li r5, 1            ; r5 is the place of the tail
first: addi r1, r1, 1
addi r4, r4, 1
la r6, BODY
add r6, r6, r4
store r1, r6
add r6, r3, r1
li r7, GREEN
store r7, r6
addi r6, r4, -3
bnz r6, first
li r2, 1            ; r2 is the direction, right to start
la r6, KEY
store r0, r6
ready: load r7, r6  ; wait until an arrow is pressed
bz r7, ready
apple: la r6, RANDOM
load r6, r6         ; a random place
add r6, r3, r6
load r7, r6
bnz r7, apple       ; not empty, try again
li r7, RED
store r7, r6
wait: la r6, CLOCK
li r7, 0
store r7, r6
tick: load r7, r6   ; wait for the clock
addi r7, r7, -7
bneg r7, tick
la r6, KEY
load r7, r6         ; which arrow was pressed?
bz r7, go
add r6, r7, r2      ; opposite ways add up to 0
bz r6, go
copy r2, r7
go: add r1, r1, r2  ; move the head
add r6, r3, r1
load r7, r6         ; what is there?
bz r7, free
addi r7, r7, -2
bnz r7, start       ; a wall or itself: start again
li r7, 1            ; an apple
jump head
free: li r7, 0
head: la r6, ATE
store r7, r6
addi r4, r4, 1      ; remember the new head
li r7, 255
and r4, r4, r7
la r6, BODY
add r6, r6, r4
store r1, r6
add r6, r3, r1
li r7, GREEN
store r7, r6        ; and draw it
la r6, ATE
load r7, r6
bnz r7, apple       ; it ate, so it stays longer
la r6, BODY
add r6, r6, r5
load r6, r6
add r6, r3, r6
store r0, r6        ; erase the tail
addi r5, r5, 1
li r7, 255
and r5, r5, r7
jump wait`.slice(1) },
];
})(typeof module === 'object' ? module.exports : window);
