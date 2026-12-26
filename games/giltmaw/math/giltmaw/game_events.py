from src.state.books import Book


class HuntBook(Book):
    def emit(self, kind, **values):
        self.add_event(dict(index=len(self.events), type=kind, **values), copy=False)

    def spin(self, board, result, vault_roll):
        extra = {} if vault_roll is None else {'vaultRoll': vault_roll}
        self.emit('reveal', board=board, usedFree=result['usedFree'], **extra)
        if result['damage']:
            self.emit('bladeStrike', damage=result['damage'], freeAward=result['freeAward'])
        if result['fire']:
            self.emit('dragonfire', crowns=result['crowns'], bonus=result['bonus'])
        if result['chest']:
            self.emit('chest', marks=result['chest'])
        if result['orb'] > 1:
            self.emit('orb', factor=result['orb'])
        if result['columns']:
            self.emit('ignite', columns=result['columns'], marks=result['ignite'])
        if result['damage'] and not result['next']['armor']:
            self.emit('vaultEnter', free=result['next']['free'])
        if result['vault']:
            self.emit('vaultGift', marks=result['vault'])
        self.emit('settle', **result)