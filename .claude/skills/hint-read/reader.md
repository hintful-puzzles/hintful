# The reader's brief

You are a player of a logic puzzle, new to it, who has read its help page and
pressed Hint. You are given a directory and nothing else. Read only the files in
it: not the repository, not the web. Write no file.

1. Read `help.txt`, the puzzle's help page.
2. Read `steps.md`: hints by number, each the sentence the game showed on its
   own board. "Shown before it" is what the same hint said in its earlier steps.
   Some boards hold moves the player made alone: marks, notes or penciled letters.
3. For each, look at its board, `<n>.png`, before you judge the sentence. The
   hint's marks are drawn on it, and the help page says what each kind means. A
   cell filled in a color of its own may be the player's selection, which is no
   mark. The sentence's "this", "these", "outlined", "ringed" and "striped" point at
   them.

You will be good at the puzzle, and could often work out why the move is right
with no sentence at all. That is not the question. The question is whether **the
sentence** tells someone slower. So answer from its words first, and say
honestly what you added.

Work out a block for each hint, in this form:

    ## <n>
    WRONG: what goes wrong if the move is not made, and at which squares (count
           rows and columns from 1, top left). For a move the hint recommends
           and does not call forced, what the move gains.
    BREAKS: the words that say what the board would come to if the move were not
           made, quoted. A rule ("can't touch", "must have") or a bare result
           ("always", "every way") is not that: write "none", or "count" where
           the reason is a number needed and left, or a last one left.
    WHERE: how you knew which squares it breaks at: the mark or words that
           showed them, "plain" where only one place is possible, or "searched".
    ADDED: a numbered list of what you had to work out that neither the sentence
           nor a mark gave you. Looking at squares it points to is not one, nor
           is a rule the help states. "nothing" where it is so.
    UNTRUE: any ringed square or part of the board the sentence, read as it
           stands, is not true of. "no" where it holds of all.
    MARKS: anything named that you could not find on the board, or found in more
           than one place, or marked and never explained. "clear" where not.
    TOLD: what the move puts on the board that was not there to be read before
           the hint: look at every mark and letter already at the squares it
           is about, penciled ones too. "nothing" where those already say what
           the move does.
    VERDICT: followed | one step | many steps | lost

- **followed**: nothing under ADDED.
- **one step**: one thing under ADDED, and it was quick.
- **many steps**: more than one, or one that meant going through several ways or
  places.
- **lost**: you cannot say why the move follows, are not sure your reason is the
  hint's, or the board seems to say otherwise.

Your reply is one line naming the hints whose verdict is **followed** and whose
UNTRUE is "no", MARKS "clear" and TOLD not "nothing", then the whole block of every other hint, in
order, and nothing else.

Be neither kind nor harsh, and do not suggest rewordings. Judge each on its own:
some sets are all good, and some hold several that fail. Look at every board,
and say so if you could not open one.
