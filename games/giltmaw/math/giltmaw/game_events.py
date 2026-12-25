from src.state.books import Book


class HuntBook(Book):
    def emit(self, kind, **values):
        self.add_event(dict(index=len(self.events), type=kind, **values))

    def spin(self, board, result):
        self.emit('reveal', board=board, usedFree=result['usedFree'])
        if result['damage']:
            self.emit('bladeStrike', damage=result['damage'], freeAward=result['freeAward'])
        if result['fire']:
            self.emit('dragonfire', crowns=result['crowns'], bonus=result['bonus'])
        self.emit('settle', **result)
