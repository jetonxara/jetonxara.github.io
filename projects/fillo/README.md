# Fillo

A programming language in Albanian that works like Python, made for people who have never programmed. *Fillo* means "start".

```
për i në rangu(3):          # for i in range(3):
    nëse i == 1:            #     if i == 1:
        printo("Tung!")     #         print("Tung!")
```

## How it works

A program goes through four steps, all in [fillo.js](fillo.js):

1. **read** cuts the text into words, numbers and symbols (tokens).
2. **parse** builds a tree that shows what belongs together.
3. **compile** turns the tree into a list of small instructions.
4. **Machine** carries out the instructions one by one, so a program can pause, wait or be stopped at any line.

[python.js](python.js) turns the same tree into real Python.

## The helper

[ai/](ai) holds a neural network with 48 neurons, trained from zero with [train.js](ai/train.js). It recognises what somebody wants, and [recipes.js](ai/recipes.js) and [helper.js](ai/helper.js) build the program from templates and test it before showing it. It understood 116 of 122 new questions. It is not a large language model.

## Tests

```
node tests.js            # the language
node tests.js --python   # also runs every program in Python and compares the results
node ai/test.js          # everything the helper can write
```
