# Sharingan Extension Makefile

EXTENSION_NAME = extension.zip
SRC_FILES = manifest.json content.js popup.html popup.js gl-utils.js shaders.js logo.png

.PHONY: all clean zip

all: zip

zip: $(SRC_FILES)
	@zip -r $(EXTENSION_NAME) $(SRC_FILES)
	@echo "Created $(EXTENSION_NAME)"

clean:
	@rm -f $(EXTENSION_NAME)
	@echo "Cleaned"
