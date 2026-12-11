# Git Reset, Reflog, and Recovering Lost Work

## The Problem: The "Oh No" Moment

I was working on the Financial Transaction module, refactoring it to use the Command Pattern (splitting it into `Transfer`, `Allocation`, and `Adjustment`). I finished the refactor, tested it, and committed it. 

But then I got distracted. I wanted to switch back to a previous state to check something in the Inventory module. Without thinking, I ran:

```bash
git reset --hard HEAD~1
```

I expected it to just rewind my workspace. Instead, it completely wiped my Financial Transaction refactor from my branch. My files were gone. 

I panicked. I thought I had just lost hours of complex ledger locking and routing logic.

## What is `HEAD`?

Before I explain how I fixed it, I had to remind myself what `HEAD` actually is. 

In Git, `HEAD` is simply a pointer to my current location in the repository history. It usually points to the latest commit on my current branch.
* `HEAD~1` means "one commit before HEAD".
* `git reset --hard HEAD~1` tells Git: *"Move the HEAD pointer back one commit, and make my working directory look exactly like that old commit, discarding anything that came after it."*

Because Git only tracks *committed* changes, a `--hard` reset deletes uncommitted work. But even worse, moving `HEAD` backwards makes it look like the newer commits never happened. 

## What is Git, and why is it so amazing?

Git is a distributed version control system. But to me, it feels like a time machine. 

Even though I used a `--hard` reset, Git **did not delete my commits**. Git has a safety net called the **Reference Log** (or **Reflog**). 

Every single time `HEAD` moves (when you commit, checkout, merge, or even reset), Git secretly records it in the `reflog`. It keeps this history for about 30 days. My work wasn't gone; it was just hidden from the normal `git log` because the branch pointer had moved.

## How I Recovered My Work (Step-by-Step)

Here are the exact steps I took to save my project.

### Step 1: Find the Lost Commit
I opened my terminal and ran:
```bash
git reflog
```
This output a massive list of everything I had done recently. I scanned the list and found the exact commit message right before the reset:
```text
7e0b37d HEAD@{2}: reset: moving to HEAD~1
ac7a62d HEAD@{3}: commit: refactor(financial): implement CQRS command pattern for transactions
```
I copied the hash `ac7a62d`. That was my lost work!

### Step 2: Protect My Current Work
Before restoring the old commit, I made sure my current work (the Inventory tests and Seeder) was safely committed so I wouldn't lose them too:
```bash
git add .
git commit -m "feat(seed): add database seeding scripts"
```

### Step 3: Use `git cherry-pick` to Restore
I didn't want to just reset back to the old commit, because that would delete the Inventory work I had just done. Instead, I used `cherry-pick`. 

A cherry-pick takes the changes from a specific commit and applies them on top of your current working state.
```bash
git cherry-pick ac7a62d
```

Just like that, Git pulled the Financial Transaction refactor out of the void and applied it perfectly on top of my new Inventory code. 

## The VS Code Timeline (Another Lifesaver)

While I was panicking, I also remembered that VS Code has a built-in safety net. 

If you right-click any file in the VS Code file explorer and select **"Open Timeline"**, you can see a chronological history of every single save you've made to that file, even if you haven't committed it to Git yet. 

I didn't end up needing it this time because the Reflog worked perfectly, but it's a great trick to know for when you accidentally delete a file before committing.

## The Lesson Learned

1. **Git never really deletes commits immediately.** The `reflog` is magic. 
2. **Never use `--hard` unless you are 100% sure.** If I just wanted to peek at an old commit, I should have used `git checkout <hash>` or `git stash`.
3. **Commit often.** If my files had been uncommitted when I did the hard reset, the Reflog wouldn't have saved me. Git only tracks what is committed.

I am genuinely excited by how robust Git is. It allows me to make mistakes and experiment without fear, knowing I can always rewind the tape.
```